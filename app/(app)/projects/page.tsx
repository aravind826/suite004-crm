import type { Metadata } from "next";
import Link from "next/link";
import { PrioDot, ProjectTags } from "@/components/project-card";
import { getProjects } from "@/lib/data";
import { byDue, fmtDue, isActive, isOverdue, isWaiting } from "@/lib/rules";
import type { Project } from "@/lib/types";

export const metadata: Metadata = { title: "Projects" };

const VIEWS = {
  active: { label: "Active", test: (p: Project) => isActive(p) },
  overdue: { label: "Overdue", test: (p: Project, now: number) => isOverdue(p, now) },
  waiting: { label: "With client", test: (p: Project) => isWaiting(p) },
  hold: { label: "On hold", test: (p: Project) => p.status === "On hold" },
  done: { label: "Delivered", test: (p: Project) => p.status === "Delivered" },
  all: { label: "All", test: () => true },
} as const;
type ViewKey = keyof typeof VIEWS;

export default async function Projects({
  searchParams,
}: {
  searchParams: Promise<{ view?: string; q?: string; client?: string; pm?: string; editor?: string }>;
}) {
  const sp = await searchParams;
  const view: ViewKey = sp.view && sp.view in VIEWS ? (sp.view as ViewKey) : "active";
  const all = await getProjects();
  const now = Date.now();
  const q = (sp.q ?? "").trim().toLowerCase();

  const filtered = all.filter(
    (p) =>
      (!sp.client || p.client_name === sp.client) &&
      (!sp.pm || p.pm === sp.pm) &&
      (!sp.editor || (p.editor ?? "").toLowerCase().includes(sp.editor.toLowerCase())) &&
      (!q ||
        [p.client_name, p.title, p.editor, p.pm, p.next_action, p.notes, p.status].join(" ").toLowerCase().includes(q)),
  );
  const rows = filtered.filter((p) => VIEWS[view].test(p, now)).sort(byDue);
  const uniq = (k: "client_name" | "pm") => [...new Set(all.map((p) => p[k]).filter(Boolean) as string[])].sort();
  const qs = (patch: Record<string, string | undefined>) => {
    const u = new URLSearchParams();
    for (const [k, v] of Object.entries({ ...sp, ...patch })) if (v) u.set(k, v);
    return `/projects?${u.toString()}`;
  };

  return (
    <div className="space-y-4">
      <h1 className="text-[32px] md:text-[44px]">Projects</h1>

      {/* Plain GET form: filters work without JavaScript and the URL can be shared. */}
      <form className="grid grid-cols-2 gap-2 md:grid-cols-[minmax(0,2fr)_repeat(3,minmax(0,1fr))_auto]" action="/projects">
        <input type="hidden" name="view" value={view} />
        <input name="q" defaultValue={sp.q} type="search" placeholder="Search client, project, editor, notes" aria-label="Search" className="field col-span-2 md:col-span-1" />
        <select name="client" defaultValue={sp.client ?? ""} aria-label="Client" className="field">
          <option value="">All clients</option>
          {uniq("client_name").map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <select name="pm" defaultValue={sp.pm ?? ""} aria-label="PM" className="field">
          <option value="">All PMs</option>
          {uniq("pm").map((c) => (
            <option key={c}>{c}</option>
          ))}
        </select>
        <input name="editor" defaultValue={sp.editor} placeholder="Editor" aria-label="Editor" className="field" />
        <button className="btn">Filter</button>
      </form>

      <div className="scroll-x -mx-4 flex gap-1.5 px-4 pb-1 md:mx-0 md:flex-wrap md:px-0">
        {(Object.keys(VIEWS) as ViewKey[]).map((k) => (
          <Link
            key={k}
            href={qs({ view: k })}
            aria-current={k === view ? "page" : undefined}
            className="flex min-h-9 flex-none items-center border border-line px-3 text-sm font-semibold rounded-lg aria-[current=page]:border-purple aria-[current=page]:bg-purple aria-[current=page]:text-paper"
          >
            {VIEWS[k].label} · {filtered.filter((p) => VIEWS[k].test(p, now)).length}
          </Link>
        ))}
      </div>

      {rows.length === 0 ? (
        <p className="py-6 text-mut">No projects match.</p>
      ) : (
        <>
          {/* Phone: cards */}
          <ul className="space-y-2.5 md:hidden">
            {rows.map((p) => (
              <li key={p.id}>
                <Link href={`/projects/${p.id}`} className="block border border-line p-3 active:bg-soft">
                  <div className="text-[13px] font-bold text-mut">
                    <PrioDot prio={p.prio} />
                    {p.client_name} {p.pm && <span className="font-normal">· {p.pm}</span>}
                  </div>
                  <div className="mt-0.5 mb-1.5 font-bold">{p.title}</div>
                  {p.next_action && <p className="mb-2 line-clamp-2 text-sm">→ {p.next_action}</p>}
                  <ProjectTags p={p} now={now} />
                </Link>
              </li>
            ))}
          </ul>
          {/* Tablet and desktop: table */}
          <div className="hidden md:block">
            <table className="w-full border-collapse text-[15px]">
              <thead>
                <tr className="border-b border-line text-left text-[13px] text-mut">
                  {["Client", "Project", "Status", "Deadline", "Editor", "PM", "Next action"].map((h) => (
                    <th key={h} className="py-2 pr-3 font-bold">
                      {h}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {rows.map((p) => (
                  <tr key={p.id} className="border-b border-line align-top hover:bg-soft">
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      <PrioDot prio={p.prio} />
                      {p.client_name}
                    </td>
                    <td className="py-2.5 pr-3 font-bold">
                      <Link href={`/projects/${p.id}`} className="hover:underline">
                        {p.title}
                      </Link>
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">
                      {isOverdue(p, now) ? <span className="tag-red">Overdue</span> : p.status}
                    </td>
                    <td className="py-2.5 pr-3 whitespace-nowrap">{fmtDue(p.due_at, p.due_time_confirmed, now)}</td>
                    <td className="py-2.5 pr-3">{p.editor}</td>
                    <td className="py-2.5 pr-3">{p.pm}</td>
                    <td className="py-2.5 pr-3 text-sm lg:max-w-[360px]">{p.next_action}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
