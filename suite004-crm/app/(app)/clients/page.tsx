import type { Metadata } from "next";
import Link from "next/link";
import { PrioDot } from "@/components/project-card";
import { getClients, getProjects } from "@/lib/data";
import { byDue, isActive, isOverdue, isWaiting } from "@/lib/rules";

export const metadata: Metadata = { title: "Clients" };

export default async function Clients() {
  const [projects, clients] = await Promise.all([getProjects(), getClients()]);
  const now = Date.now();
  const names = [...new Set([...clients.map((c) => c.name), ...projects.map((p) => p.client_name)])].sort((a, b) =>
    a.localeCompare(b),
  );
  const withWork = names
    .map((n) => {
      const ps = projects.filter((p) => p.client_name === n);
      return { n, active: ps.filter(isActive).sort(byDue), overdue: ps.filter((p) => isOverdue(p, now)).length, waiting: ps.filter(isWaiting).length };
    })
    .sort((a, b) => b.overdue - a.overdue || b.active.length - a.active.length || a.n.localeCompare(b.n));

  return (
    <div className="space-y-4">
      <h1 className="text-[32px] md:text-[44px]">Clients</h1>
      <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {withWork.map(({ n, active, overdue, waiting }) => (
          <section key={n} className="border-t-4 border-ink pt-2.5">
            <h2 className="text-2xl">
              <Link href={`/projects?view=all&client=${encodeURIComponent(n)}`} className="hover:underline">
                {n}
              </Link>
            </h2>
            <p className="mt-1 text-sm text-mut">
              {active.length} active
              {overdue > 0 && <b className="text-accent"> · {overdue} overdue</b>}
              {waiting > 0 && ` · ${waiting} with client`}
            </p>
            <ul className="mt-2">
              {active.length === 0 && <li className="py-2 text-sm text-mut">No active projects</li>}
              {active.map((p) => (
                <li key={p.id} className="border-b border-line">
                  <Link href={`/projects/${p.id}`} className="flex min-h-11 items-center justify-between gap-2 py-2 text-[15px]">
                    <span>
                      <PrioDot prio={p.prio} />
                      {p.title}
                    </span>
                    <span className={`flex-none text-[13px] ${isOverdue(p, now) ? "font-bold text-accent" : "text-mut"}`}>
                      {isOverdue(p, now) ? "Overdue" : p.status}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          </section>
        ))}
      </div>
    </div>
  );
}
