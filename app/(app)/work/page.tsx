import type { Metadata } from "next";
import Link from "next/link";
import { getEditors, getProjects } from "@/lib/data";
import { deliveredDate, deliveredLabel, deliveredMonth, fmtMonth, hasEditor } from "@/lib/rules";
import type { Project } from "@/lib/types";

export const metadata: Metadata = { title: "Delivered work" };

const safeHref = (u: string | null) => (u && /^https:\/\//i.test(u) ? u : null);

/** Every delivered project, newest month first. Under each project: editor, Frame link, date or month. */
export default async function DeliveredWork({
  searchParams,
}: {
  searchParams: Promise<{ client?: string; editor?: string; q?: string }>;
}) {
  const sp = await searchParams;
  const [all, editors] = await Promise.all([getProjects(), getEditors()]);
  const delivered = all.filter((p) => p.status === "Delivered");
  const q = (sp.q ?? "").trim().toLowerCase();
  const rows = delivered.filter(
    (p) =>
      (!sp.client || p.client_name === sp.client) &&
      (!sp.editor || hasEditor(p, sp.editor)) &&
      (!q || [p.client_name, p.title, p.editor, p.notes].join(" ").toLowerCase().includes(q)),
  );

  const groups = new Map<string, Project[]>();
  for (const p of rows) {
    const k = deliveredMonth(p) ?? "";
    groups.set(k, [...(groups.get(k) ?? []), p]);
  }
  const months = [...groups.keys()].sort((a, b) => (!a ? 1 : !b ? -1 : b.localeCompare(a)));
  const clients = [...new Set(delivered.map((p) => p.client_name))].sort((a, b) => a.localeCompare(b));

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-[32px] md:text-[44px]">Delivered work</h1>
        <p className="mt-1 text-sm text-mut">
          {rows.length} of {delivered.length} delivered projects · from the dashboard and the Premium clients tracker
        </p>
      </div>

      <form action="/work" className="grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,2fr)_minmax(0,1fr)_minmax(0,1fr)_auto]">
        <input name="q" type="search" defaultValue={sp.q} placeholder="Search project, client, editor" aria-label="Search" className="field col-span-2 md:col-span-1" />
        <select name="client" defaultValue={sp.client ?? ""} aria-label="Client" className="field">
          <option value="">All clients</option>
          {clients.map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select name="editor" defaultValue={sp.editor ?? ""} aria-label="Editor" className="field">
          <option value="">All editors</option>
          {editors.map((e) => (
            <option key={e.id} value={e.name}>
              {e.name}
              {e.freelancer ? " (freelancer)" : ""}
            </option>
          ))}
        </select>
        <button className="btn col-span-2 md:col-span-1">Filter</button>
      </form>

      {months.length === 0 && <p className="text-mut">No delivered projects match.</p>}

      {months.map((m) => {
        const items = (groups.get(m) ?? []).sort(
          (a, b) => (deliveredDate(b) ?? "").localeCompare(deliveredDate(a) ?? "") || a.client_name.localeCompare(b.client_name),
        );
        return (
          <section key={m || "none"} aria-labelledby={`m-${m || "none"}`}>
            <h2 id={`m-${m || "none"}`} className="flex items-baseline justify-between border-t border-line pt-2.5 text-2xl">
              {fmtMonth(m || null)}
              <span className="text-sm font-semibold text-mut">{items.length}</span>
            </h2>
            <ul className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {items.map((p) => {
                const links = [p.link, ...(p.extra_links ?? [])].map(safeHref).filter((u): u is string => !!u);
                return (
                  <li key={p.id} className="flex flex-col gap-1.5 border border-line p-3">
                    <span className="text-[13px] font-bold text-mut">{p.client_name}</span>
                    <Link href={`/projects/${p.id}`} className="text-[17px] leading-snug font-bold hover:underline">
                      {p.title}
                    </Link>
                    <dl className="mt-1 grid grid-cols-[auto_minmax(0,1fr)] gap-x-3 gap-y-0.5 border-t border-line pt-2 text-sm">
                      <dt className="text-mut">Editor</dt>
                      <dd className="break-words">{p.editor || "Not recorded"}</dd>
                      <dt className="text-mut">Frame</dt>
                      <dd className="break-words">
                        {links.length === 0
                          ? "No link"
                          : links.map((u, i) => (
                              <span key={u + i}>
                                {i > 0 && " · "}
                                <a href={u} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                                  {links.length > 1 ? `Link ${i + 1}` : "Open on Frame.io"}
                                </a>
                              </span>
                            ))}
                      </dd>
                      <dt className="text-mut">{deliveredDate(p) ? "Date" : "Month"}</dt>
                      <dd>{deliveredLabel(p)}</dd>
                    </dl>
                  </li>
                );
              })}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
