import Link from "next/link";
import { DayQueue } from "@/components/day-queue";
import { HandoverButton } from "@/components/handover-button";
import { CopyButton } from "@/components/copy-button";
import { ReplyCard } from "@/components/reply-card";
import { getBriefs, getLastSyncRuns, getOpenReplies, getPendingReviews, getProjects, getRecentVisits, getViewer } from "@/lib/data";
import { dayBuckets, daysSince, fmtDateTime, fmtDue, isActive, isOverdue, isWaiting, istDate, nudgeText, TZ } from "@/lib/rules";
import { markAllBriefsSeen } from "@/lib/actions";

export default async function MyDay() {
  const [projects, briefs, reviews, runs, recent, replies, viewer] = await Promise.all([
    getProjects(),
    getBriefs(),
    getPendingReviews(),
    getLastSyncRuns(1),
    getRecentVisits(8),
    getOpenReplies(),
    getViewer(),
  ]);
  const now = Date.now();
  const buckets = dayBuckets(projects, now);
  const newBriefs = briefs.filter((b) => !b.seen_at);
  const t = istDate(now);
  const kpis = [
    { label: "Active", n: projects.filter((p) => isActive(p) && p.status !== "On hold").length, href: "/projects" },
    { label: "Overdue", n: projects.filter((p) => isOverdue(p, now)).length, href: "/projects?view=overdue", hot: true },
    {
      label: "Due today",
      n: projects.filter((p) => isActive(p) && !isOverdue(p, now) && !isWaiting(p) && p.due_at && istDate(p.due_at) === t).length,
      href: "/",
    },
    { label: "With client", n: projects.filter(isWaiting).length, href: "/projects?view=waiting" },
  ];
  const lastRun = runs[0];
  // Work that's been with the client 2+ days: chase it, oldest first.
  const chase = buckets.waiting.filter((p) => (daysSince(p.sent_on, now) ?? 0) >= 2).slice(0, 8);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[32px] md:text-[40px]">{greeting(now)}{firstName(viewer.email) && `, ${firstName(viewer.email)}`}.</h1>
          <p className="mt-1.5 text-[15px] text-mut">
            <b className="text-ink">{kpis[0].n} active</b>
            {" · "}
            <b className={kpis[1].n ? "text-accent" : "text-ink"}>{kpis[1].n} overdue</b>
            {" · "}
            <b className="text-ink">
              {replies.length} {replies.length === 1 ? "client" : "clients"} waiting on you
            </b>
          </p>
          <p className="mt-1 text-[13px] text-mut">
            {new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "long", day: "numeric", month: "long" }).format(now)} · times in IST
            {lastRun?.finished_at && (
              <>
                {" · "}↻ Tally checked {fmtDateTime(lastRun.finished_at)}
                {lastRun.ok === false && <span className="text-accent"> (failed)</span>}
              </>
            )}
          </p>
        </div>
        <HandoverButton projects={projects} />
      </div>

      <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {kpis.map((k) => (
          <Link
            key={k.label}
            href={k.href}
            className={`card p-4 hover:border-lpurple/60 ${k.hot && k.n > 0 ? "border-maroon bg-gradient-to-b from-maroon/30 to-maroon/5" : ""}`}
          >
            <b className={`font-display block text-[40px] leading-none font-semibold md:text-[52px] ${k.hot && k.n > 0 ? "text-accent" : ""}`}>
              {k.n}
            </b>
            <span className="text-sm text-mut">{k.label}</span>
          </Link>
        ))}
      </div>

      {replies.length > 0 && (
        <section aria-labelledby="waiting-on-us">
          <h2 id="waiting-on-us" className="flex flex-wrap items-center justify-between gap-2 text-[22px] text-accent">
            <span className="flex items-center gap-2.5">
              Clients waiting on us
              <span className="rounded-full bg-maroon px-2 py-0.5 font-sans text-xs font-bold text-ink">{replies.length}</span>
            </span>
            <span className="font-sans text-[13px] font-semibold text-mut">
              drafts as of{" "}
              {new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true }).format(
                new Date(replies.reduce((m, r) => (r.updated_at > m ? r.updated_at : m), replies[0].updated_at)),
              )}
            </span>
          </h2>
          <p className="mt-1 text-sm text-mut">Edit if needed, copy, then send it yourself in the chat. Nothing is sent from here.</p>
          <ul className="mt-3 grid grid-cols-1 gap-3 md:grid-cols-2 xl:grid-cols-3">
            {replies.map((r) => (
              <ReplyCard key={r.id} r={r} now={now} projectExists={!!r.project_id && projects.some((p) => p.id === r.project_id)} />
            ))}
          </ul>
        </section>
      )}

      <section aria-labelledby="up-next">
        <h2 id="up-next" className="mb-3 flex items-center gap-2.5 text-[22px] text-lgreen">
          Up next
          <span className="rounded-full bg-lgreen/15 px-2 py-0.5 font-sans text-xs font-bold">
            {buckets.overdue.length + buckets.today.length + buckets.waiting.length + buckets.next.length}
          </span>
        </h2>
        <DayQueue buckets={buckets} now={now} />
      </section>

      {recent.length > 0 && (
        <nav aria-label="Recently visited" className="scroll-x -mx-4 flex items-center gap-2 px-4 md:mx-0 md:px-0">
          <span className="flex-none text-[13px] font-bold text-mut">Recently visited</span>
          {recent.map((p) => (
            <Link
              key={p.id}
              href={`/projects/${p.id}`}
              className="flex min-h-9 max-w-64 flex-none items-center truncate rounded-lg border border-line bg-soft px-3 text-sm hover:border-lpurple/60"
              title={`${p.client_name} · ${p.title}`}
            >
              <span className="truncate">
                <b>{p.client_name}</b> · {p.title}
              </span>
            </Link>
          ))}
        </nav>
      )}

      {(newBriefs.length > 0 || reviews.length > 0) && (
        <section aria-labelledby="new-briefs" className="card overflow-hidden">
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

      {chase.length > 0 && (
        <section aria-labelledby="chase" className="card p-4">
          <h2 id="chase" className="text-xl">
            Chase today <span className="text-mut">{chase.length}</span>
          </h2>
          <p className="mt-1 text-sm text-mut">With the client for 2+ days. Copy a drafted nudge and send it yourself in the client group.</p>
          <ul className="mt-2 divide-y divide-line">
            {chase.map((p) => (
              <li key={p.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center sm:justify-between">
                <Link href={`/projects/${p.id}`} className="min-w-0 hover:underline">
                  <span className="block text-[13px] font-bold text-mut">{p.client_name}</span>
                  <b>{p.title}</b>
                  <span className="ml-2 text-sm text-accent">No reply {daysSince(p.sent_on, now)}d</span>
                </Link>
                <CopyButton text={nudgeText(p, now)} label="Copy nudge" />
              </li>
            ))}
          </ul>
        </section>
      )}


    </div>
  );
}

function greeting(now: number): string {
  const h = Number(new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", hourCycle: "h23" }).format(now));
  return h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
}

/** "aravind@suite004.com" → "Aravind". */
function firstName(email: string | null | undefined): string {
  const local = String(email ?? "").split("@")[0].split(/[._+-]/)[0];
  return local ? local[0].toUpperCase() + local.slice(1).toLowerCase() : "";
}
