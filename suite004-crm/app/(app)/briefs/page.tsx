import type { Metadata } from "next";
import Link from "next/link";
import { AssignClientForm } from "@/components/assign-client-form";
import { SyncButton } from "@/components/sync-button";
import { getBriefs, getClients, getLastSyncRuns, getPendingReviews } from "@/lib/data";
import { fmtDateTime, fmtDue } from "@/lib/rules";
import { markAllBriefsSeen, markBriefSeen } from "@/lib/actions";

export const metadata: Metadata = { title: "Briefs" };

export default async function Briefs() {
  const [briefs, reviews, runs, clients] = await Promise.all([getBriefs(), getPendingReviews(), getLastSyncRuns(5), getClients()]);
  const now = Date.now();
  const unseen = briefs.filter((b) => !b.seen_at);
  const needsClient = reviews.filter((r) => r.kind === "needs_client" && r.project_id);
  const clientNames = clients.map((c) => c.name);

  return (
    <div className="space-y-8">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-[32px] md:text-[44px]">Briefs</h1>
          <p className="mt-1 text-sm text-mut">From the Tally brief form: instantly, plus a check at 9:40 AM and 5:30 PM IST.</p>
        </div>
        <SyncButton />
      </div>

      {needsClient.length > 0 && (
        <section id="needs-client" aria-labelledby="nc" className="scroll-mt-20">
          <h2 id="nc" className="mb-3 border-t-4 border-accent pt-2.5 text-xl text-accent">
            Needs a client · {needsClient.length}
          </h2>
          <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
            {needsClient.map((r) => {
              const b = briefs.find((x) => x.project_id === r.project_id);
              return (
                <div key={r.id} className="border border-line p-3">
                  <Link href={`/projects/${r.project_id}`} className="font-bold hover:underline">
                    {b?.project?.title ?? "Brief"}
                  </Link>
                  <p className="mb-3 text-sm text-mut">{r.evidence}</p>
                  <AssignClientForm projectId={r.project_id!} suggestion={b?.submitted_name ?? ""} clients={clientNames} />
                </div>
              );
            })}
          </div>
        </section>
      )}

      <section aria-labelledby="nb">
        <div className="mb-3 flex items-center justify-between border-t-4 border-ink pt-2.5">
          <h2 id="nb" className="text-xl">
            New · {unseen.length}
          </h2>
          {unseen.length > 0 && (
            <form action={markAllBriefsSeen}>
              <button className="btn-sm">Mark all seen</button>
            </form>
          )}
        </div>
        {unseen.length === 0 ? <p className="text-sm text-mut">You're up to date.</p> : <BriefList items={unseen} now={now} showSeen />}
      </section>

      <section aria-labelledby="ab">
        <h2 id="ab" className="mb-3 border-t-4 border-ink pt-2.5 text-xl">
          All briefs
        </h2>
        {briefs.length === 0 ? <p className="text-sm text-mut">No briefs yet.</p> : <BriefList items={briefs} now={now} />}
      </section>

      <section aria-labelledby="sr">
        <h2 id="sr" className="mb-3 border-t-4 border-ink pt-2.5 text-xl">
          Recent Tally checks
        </h2>
        {runs.length === 0 ? (
          <p className="text-sm text-mut">No scheduled checks have run yet. The first will be at the next 9:40 AM or 5:30 PM.</p>
        ) : (
          <ul className="divide-y divide-line text-sm">
            {runs.map((r) => (
              <li key={r.id} className="flex flex-wrap justify-between gap-2 py-2">
                <span>
                  {fmtDateTime(r.started_at)} · {r.trigger ?? "run"}
                </span>
                <span className={r.ok === false ? "text-accent" : r.ok ? "text-green" : "text-mut"}>
                  {r.ok === null ? "Running…" : r.ok ? (r.note ?? "OK") : (r.error ?? "Failed")}
                </span>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function BriefList({ items, now, showSeen = false }: { items: Awaited<ReturnType<typeof getBriefs>>; now: number; showSeen?: boolean }) {
  return (
    <ul className="divide-y divide-line border-y border-line">
      {items.map((b) => (
        <li key={b.id} className="flex flex-col gap-2 py-3 sm:flex-row sm:items-center">
          <Link href={`/projects/${b.project_id}`} className="min-w-0 flex-1">
            <span className="block text-[13px] font-bold text-mut">
              {b.project?.client_name ?? b.submitted_name}
              {!b.project?.client_id && <span className="text-accent"> · needs client</span>}
            </span>
            <span className="block font-bold hover:underline">{b.project?.title ?? "Untitled brief"}</span>
            <span className="mt-1 flex flex-wrap gap-1.5 text-[13px]">
              {b.project?.due_at && <span className="tag-amber">Due {fmtDue(b.project.due_at, false, now)}</span>}
              {b.project_type && <span className="tag">{b.project_type}</span>}
              {b.aspect_ratio && <span className="tag">{b.aspect_ratio}</span>}
              {b.missing.length > 0 && <span className="tag-red">Missing: {b.missing.join(", ")}</span>}
              <span className="tag">Received {fmtDateTime(b.created_at)}</span>
            </span>
          </Link>
          {showSeen && (
            <form action={markBriefSeen.bind(null, b.id)}>
              <button className="btn-sm">Mark seen</button>
            </form>
          )}
        </li>
      ))}
    </ul>
  );
}
