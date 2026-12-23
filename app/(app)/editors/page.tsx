import type { Metadata } from "next";
import Link from "next/link";
import { PrioDot } from "@/components/project-card";
import { getEditors, getProjects } from "@/lib/data";
import { addDays, byDue, deliveredMonth, editorNames, fmtDue, hasEditor, isActive, isOverdue, istDate, TZ } from "@/lib/rules";
import { OUR_MOVE, type Project } from "@/lib/types";

export const metadata: Metadata = { title: "Editors" };

/**
 * Who's on what this week. Each editor gets a lane of the next 7 days (by client deadline),
 * plus what's with the client. "Free" means nothing on our side right now.
 * Assignments come from the dashboard, kept up to date from the Task Assignment Sheet and WhatsApp.
 */
export default async function Editors() {
  const [projects, editors] = await Promise.all([getProjects(), getEditors()]);
  const now = Date.now();
  const today = istDate(now);
  const days = Array.from({ length: 7 }, (_, i) => addDays(today, i));
  const live = projects.filter((p) => isActive(p) && p.status !== "On hold");
  const ym = today.slice(0, 7);
  const roster = new Set(editors.map((e) => e.name.toLowerCase()));
  const unassigned = live.filter((p) => editorNames(p.editor).length === 0).sort(byDue);
  const others = live.filter((p) => editorNames(p.editor).length > 0 && !editorNames(p.editor).some((n) => roster.has(n.toLowerCase())));
  const dayLabel = (d: string) =>
    d === today ? "Today" : new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric" }).format(new Date(`${d}T12:00:00+05:30`));

  const lanes = editors.map((e) => {
    const mine = live.filter((p) => hasEditor(p, e.name)).sort(byDue);
    const ours = mine.filter((p) => OUR_MOVE.has(p.status));
    return {
      e,
      mine,
      ours,
      overdue: mine.filter((p) => isOverdue(p, now)),
      waiting: mine.filter((p) => p.status === "With client"),
      later: ours.filter((p) => !p.due_at || istDate(p.due_at) > days[6]),
      doneThisMonth: projects.filter((p) => p.status === "Delivered" && hasEditor(p, e.name) && deliveredMonth(p) === ym).length,
    };
  });
  const free = lanes.filter((l) => l.ours.length === 0);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-[32px] md:text-[44px]">Editors</h1>
        <p className="mt-1 text-sm text-mut">
          {free.length ? (
            <>
              Free now: <b className="text-green">{free.map((l) => l.e.name).join(", ")}</b>
            </>
          ) : (
            "Everyone has work on our side"
          )}
          {" · "}deadlines are client deadlines, IST
        </p>
      </div>

      {/* Week lanes: wide screens show a 7-day grid; phones stack each editor. */}
      <div className="space-y-4">
        {lanes.map(({ e, mine, ours, overdue, waiting, later, doneThisMonth }) => (
          <section key={e.id} aria-labelledby={`ed-${e.id}`} className={`card p-4 ${ours.length ? "" : "border-olive/60"}`}>
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <h2 id={`ed-${e.id}`} className="text-xl">
                <Link href={`/projects?view=active&editor=${encodeURIComponent(e.name)}`} className="hover:underline">
                  {e.name}
                </Link>
                {e.freelancer && <span className="ml-2 text-sm font-semibold text-mut">freelancer</span>}
              </h2>
              <p className="text-sm text-mut">
                {ours.length ? (
                  <b className="text-ink">{ours.length} in work</b>
                ) : (
                  <b className="text-green">Free</b>
                )}
                {overdue.length > 0 && <b className="text-accent"> · {overdue.length} overdue</b>}
                {" · "}
                {waiting.length} with client · {doneThisMonth} delivered this month
              </p>
            </div>

            {mine.length === 0 ? (
              <p className="py-2 text-sm text-mut">Nothing assigned</p>
            ) : (
              <>
                <ol className={`mt-2 hidden grid-cols-7 gap-px bg-line ${ours.length ? "lg:grid" : ""}`}>
                  {days.map((d, i) => {
                    const items = ours.filter((p) => p.due_at && (i === 0 ? istDate(p.due_at) <= d : istDate(p.due_at) === d));
                    return (
                      <li key={d} className="min-h-20 bg-paper p-1.5">
                        <span className={`block text-xs font-bold ${i === 0 ? "text-accent" : "text-mut"}`}>{dayLabel(d)}</span>
                        {items.map((p) => (
                          <Chip key={p.id} p={p} now={now} />
                        ))}
                      </li>
                    );
                  })}
                </ol>
                <ul className="mt-2 divide-y divide-line lg:hidden">
                  {ours.map((p) => (
                    <li key={p.id}>
                      <Row p={p} now={now} />
                    </li>
                  ))}
                </ul>
                {(later.length > 0 || waiting.length > 0) && (
                  <div className="mt-2 flex flex-wrap gap-1.5 text-[13px]">
                    {later.map((p) => (
                      <Link key={p.id} href={`/projects/${p.id}`} className="tag hover:underline">
                        Later/no date: {p.client_name} · {p.title}
                      </Link>
                    ))}
                    {waiting.map((p) => (
                      <Link key={p.id} href={`/projects/${p.id}`} className="tag-amber hover:underline">
                        With client: {p.client_name} · {p.title}
                      </Link>
                    ))}
                  </div>
                )}
              </>
            )}
          </section>
        ))}
      </div>

      {(unassigned.length > 0 || others.length > 0) && (
        <div className="grid grid-cols-1 gap-6 md:grid-cols-2">
          {unassigned.length > 0 && (
            <section aria-labelledby="unassigned" className="border-t-2 border-maroon pt-2.5">
              <h2 id="unassigned" className="text-xl">
                Not assigned <span className="text-accent">{unassigned.length}</span>
              </h2>
              <ul className="mt-2 divide-y divide-line">
                {unassigned.map((p) => (
                  <li key={p.id}>
                    <Row p={p} now={now} />
                  </li>
                ))}
              </ul>
            </section>
          )}
          {others.length > 0 && (
            <section aria-labelledby="others" className="border-t border-line pt-2.5">
              <h2 id="others" className="text-xl">Editors not on the list</h2>
              <ul className="mt-2 divide-y divide-line">
                {others.map((p) => (
                  <li key={p.id}>
                    <Row p={p} now={now} showEditor />
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>
      )}
    </div>
  );
}

function Chip({ p, now }: { p: Project; now: number }) {
  const od = isOverdue(p, now);
  return (
    <Link
      href={`/projects/${p.id}`}
      className={`mt-1 block border-l-4 px-1.5 py-1 text-xs leading-snug hover:bg-soft ${od ? "border-accent bg-accent/10" : p.prio === "high" ? "border-amber" : "border-line"}`}
    >
      <b className="block">{p.client_name}</b>
      {p.title}
      {od && <span className="block font-bold text-accent">Overdue</span>}
    </Link>
  );
}

function Row({ p, now, showEditor = false }: { p: Project; now: number; showEditor?: boolean }) {
  const od = isOverdue(p, now);
  return (
    <Link href={`/projects/${p.id}`} className="flex items-start justify-between gap-3 py-2.5 hover:bg-soft">
      <span className="min-w-0">
        <PrioDot prio={p.prio} />
        {p.client_name} · <b>{p.title}</b>
        {showEditor && p.editor && <span className="block text-sm text-mut">{p.editor}</span>}
      </span>
      <span className={`flex-none text-sm ${od ? "font-bold text-accent" : "text-mut"}`}>
        {od ? "Overdue" : p.due_at ? fmtDue(p.due_at, p.due_time_confirmed, now) : p.status}
      </span>
    </Link>
  );
}
