import Link from "next/link";
import { DayBoard } from "@/components/day-board";
import { HandoverButton } from "@/components/handover-button";
import { getBriefs, getLastSyncRuns, getPendingReviews, getProjects } from "@/lib/data";
import { dayBuckets, fmtDateTime, fmtDue, isActive, isOverdue, isWaiting, istDate, TZ } from "@/lib/rules";
import { markAllBriefsSeen } from "@/lib/actions";

export default async function MyDay() {
  const [projects, briefs, reviews, runs] = await Promise.all([
    getProjects(),
    getBriefs(),
    getPendingReviews(),
    getLastSyncRuns(1),
  ]);
  const now = Date.now();
  const buckets = dayBuckets(projects, now);
  const newBriefs = briefs.filter((b) => !b.seen_at);
  const t = istDate(now);
  const kpis = [
    { label: "Active", n: projects.filter(isActive).length, href: "/projects" },
    { label: "Overdue", n: projects.filter((p) => isOverdue(p, now)).length, href: "/projects?view=overdue", hot: true },
    {
      label: "Due today",
      n: projects.filter((p) => isActive(p) && !isOverdue(p, now) && !isWaiting(p) && p.due_at && istDate(p.due_at) === t).length,
      href: "/",
    },
    { label: "With client", n: projects.filter(isWaiting).length, href: "/projects?view=waiting" },
  ];
  const lastRun = runs[0];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[32px] md:text-[44px]">My day</h1>
          <p className="mt-1 text-sm text-mut">
            {new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(now)} · times in IST
            {lastRun?.finished_at && (
              <>
                {" · "}Tally checked {fmtDateTime(lastRun.finished_at)}
                {lastRun.ok === false && <span className="text-accent"> (failed)</span>}
              </>
            )}
          </p>
        </div>
        <HandoverButton projects={projects} />
      </div>

      <div className="grid grid-cols-2 gap-px border-t-2 border-ink bg-line sm:grid-cols-4">
        {kpis.map((k) => (
          <Link key={k.label} href={k.href} className="bg-paper p-3 hover:bg-soft">
            <b className={`block text-[40px] leading-none font-extrabold [font-stretch:112%] md:text-[56px] ${k.hot && k.n > 0 ? "text-accent" : ""}`}>
              {k.n}
            </b>
            <span className="text-sm text-mut">{k.label}</span>
          </Link>
        ))}
      </div>

      {(newBriefs.length > 0 || reviews.length > 0) && (
        <section aria-labelledby="new-briefs" className="border-2 border-ink">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line bg-soft px-3 py-2.5">
            <h2 id="new-briefs" className="text-xl">
              New briefs <span className="text-accent">{newBriefs.length}</span>
            </h2>
            <div className="flex gap-2">
              {reviews.length > 0 && (
                <Link href="/briefs#needs-client" className="btn-sm border-accent text-accent">
                  {reviews.length} need a client
                </Link>
              )}
              {newBriefs.length > 0 && (
                <form action={markAllBriefsSeen}>
                  <button className="btn-sm">Mark all seen</button>
                </form>
              )}
            </div>
          </div>
          <ul className="divide-y divide-line">
            {newBriefs.slice(0, 6).map((b) => (
              <li key={b.id}>
                <Link href={`/projects/${b.project_id}`} className="flex flex-col gap-1 px-3 py-3 hover:bg-soft sm:flex-row sm:items-center sm:gap-4">
                  <span className="min-w-0 flex-1">
                    <span className="block text-[13px] font-bold text-mut">
                      {b.project?.client_name ?? b.submitted_name}
                      {!b.project?.client_id && <span className="text-accent"> · needs client</span>}
                    </span>
                    <span className="block font-bold">{b.project?.title ?? "Untitled brief"}</span>
                  </span>
                  <span className="flex flex-wrap gap-1.5 text-[13px]">
                    {b.project?.due_at && <span className="tag-amber">Due {fmtDue(b.project.due_at, false, now)}</span>}
                    {b.missing.length > 0 && <span className="tag-red">Missing: {b.missing.join(", ")}</span>}
                    <span className="tag">Received {fmtDateTime(b.created_at)}</span>
                  </span>
                </Link>
              </li>
            ))}
          </ul>
          {newBriefs.length > 6 && (
            <Link href="/briefs" className="block border-t border-line px-3 py-2.5 text-sm font-bold">
              See all {newBriefs.length} new briefs →
            </Link>
          )}
        </section>
      )}

      <DayBoard buckets={buckets} now={now} />
    </div>
  );
}
