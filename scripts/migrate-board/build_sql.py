"""Build seed SQL for the Supabase CRM from an export of the old artifact board.

One-off migration script, kept for reference. Output contains client data: never commit it.

Usage: python3 -I build_sql.py board.txt > seed.sql
"""
import json
import sys
from datetime import datetime, timezone

# Client roster (from claude/premium-clients.md plus clients the board already tracks).
# contacts: email domains / numbers used to match a brief's contact field.
# aliases: other names a client might type in "Your Name/Company Name".
CLIENTS = [
    ("Arcform", ["Jordan Mitchell"], [], ["Jordan (Arcform) x Suite004"]),
    ("Vega 24", ["Vega24", "Vega", "Tia Samaha", "Bella Kwong"], [], ["Vega 24 x Lobby"]),
    ("Edmentum", ["Kandice Levero", "Katie Gallagher", "AJ Rivvers"], ["edmentum.com"], []),
    ("Distrokid", ["DistroKid"], [], []),
    ("Upstox", ["Angelica Kinny"], [], ["Upstox x Lobby"]),
    ("Rilla", ["Rilla Voice", "Thrisha"], ["rilla"], ["RILLA x Lobby", "Rilla x Lobby (Podcast)"]),
    ("Flash Frames", ["FlashFrames", "Jonathan Fine", "Raunak"], [], ["FlashFrames x Lobby"]),
    ("Zimo", ["Zimo Media"], ["zimo-media.com"], ["Flex production chat - zimo"]),
    ("Adside", ["Adside.ai", "Nate Denier", "Nathan Denier", "Delphine El Darai", "Robin Choy"], ["adside.ai"], ["Adside x Suite004"]),
    ("Tiff", [], [], ["TIFF X LOBBY"]),
    ("Nike Golf (NOVA)", ["Nike Golf"], [], ["Nike Golf x NOVA x Edit Lobby"]),
    ("P&G Mielle (NOVA)", ["Mielle", "P&G Mielle"], [], []),
    ("Krane", [], [], []),
    ("Pam AI", ["PAM AI", "Pam"], [], []),
    ("Good Day Daisy", [], [], []),
]


def q(v):
    """SQL literal for a string (or NULL)."""
    if v is None or v == "":
        return "null"
    return "'" + str(v).replace("'", "''") + "'"


def arr(items):
    if not items:
        return "'{}'::text[]"
    return "array[" + ",".join(q(i) for i in items) + "]::text[]"


def ms_to_ts(ms):
    if not isinstance(ms, (int, float)):
        return "now()"
    return q(datetime.fromtimestamp(ms / 1000, tz=timezone.utc).isoformat())


def due_sql(due):
    if not due:
        return "null", "false"
    if "T" in due:
        return f"({q(due.replace('T', ' '))}::timestamp at time zone 'Asia/Kolkata')", "true"
    return f"(({q(due)}::date + time '23:59') at time zone 'Asia/Kolkata')", "false"


def main(path):
    rows = []
    with open(path, encoding="utf-8") as fh:
        for line in fh:
            line = line.strip()
            if line:
                rows.append(json.loads(line))

    out = ["begin;", "select set_config('app.source', 'board_migration', true);"]

    names = {c[0] for c in CLIENTS}
    clients = list(CLIENTS)
    for r in rows:  # any client on the board that the roster lacks
        n = r["data"].get("client")
        if n and n not in names:
            clients.append((n, [], [], []))
            names.add(n)

    for name, aliases, contacts, groups in clients:
        out.append(
            "insert into public.clients(name, aliases, contacts, whatsapp_groups) values "
            f"({q(name)}, {arr(aliases)}, {arr(contacts)}, {arr(groups)}) on conflict (name) do nothing;"
        )

    for r in rows:
        d = r["data"]
        due, confirmed = due_sql(d.get("due", ""))
        link = d.get("link") or ""
        out.append(
            "insert into public.projects(id, client_id, client_name, title, status, prio, due_at, due_time_confirmed, "
            "sent_on, editor, pm, next_action, link, notes, source, created_at, updated_at) values ("
            f"{q(r['id'])}, (select id from public.clients where name = {q(d.get('client'))}), {q(d.get('client'))}, "
            f"{q(d.get('title'))}, {q(d.get('status') or 'Brief')}, {q(d.get('prio') or 'med')}, {due}, {confirmed}, "
            f"{q(d.get('sent')) + '::date' if d.get('sent') else 'null'}, {q(d.get('editor'))}, {q(d.get('pm'))}, "
            f"{q(d.get('next'))}, {q(link if link.startswith('https://') else '')}, {q(d.get('notes'))}, 'board', "
            f"{ms_to_ts(d.get('created'))}, {ms_to_ts(d.get('updated'))}) on conflict (id) do nothing;"
        )

    out.append(
        "insert into public.sync_runs(source, finished_at, ok, changes, note) values "
        f"('board_migration', now(), true, {len(rows)}, 'Copied {len(rows)} projects from the artifact board');"
    )
    out.append("commit;")
    print("\n".join(out))


if __name__ == "__main__":
    main(sys.argv[1])
