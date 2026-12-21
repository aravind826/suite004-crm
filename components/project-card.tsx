import Link from "next/link";
import { daysSince, fmtDue, isOverdue, isWaiting, istDate } from "@/lib/rules";
import type { Project } from "@/lib/types";

const PRIO_DOT = { high: "bg-accent", med: "bg-amber", low: "bg-line" } as const;

export function PrioDot({ prio }: { prio: Project["prio"] }) {
  return <span className={`mr-1.5 inline-block size-2.5 rounded-full align-[1px] ${PRIO_DOT[prio]}`} aria-label={`${prio} priority`} />;
}

/** Status/deadline tags shared by cards and rows. */
export function ProjectTags({ p, now, showEditor = true }: { p: Project; now: number; showEditor?: boolean }) {
  const tags: React.ReactNode[] = [];
  if (isOverdue(p, now)) tags.push(<span key="o" className="tag-red">Overdue · {fmtDue(p.due_at, p.due_time_confirmed, now)}</span>);
  else if (p.due_at && p.status !== "Delivered")
    tags.push(
      <span key="d" className={istDate(p.due_at) === istDate(now) && !isWaiting(p) ? "tag-amber" : "tag"}>
        Due {fmtDue(p.due_at, p.due_time_confirmed, now)}
        {!p.due_time_confirmed && " · time?"}
      </span>,
    );
  if (isWaiting(p)) {
    const d = daysSince(p.sent_on, now);
    tags.push(
      <span key="w" className={d !== null && d >= 2 ? "tag-red" : "tag-amber"}>
        {d === null ? "Awaiting feedback" : d === 0 ? "Sent today" : d >= 2 ? `No reply ${d}d · nudge` : `Waiting ${d}d`}
      </span>,
    );
  } else if (p.status === "Delivered") tags.push(<span key="s" className="tag-green">Delivered</span>);
  else tags.push(<span key="s" className="tag">{p.status}</span>);
  if (p.source === "tally" && p.status === "Brief") tags.push(<span key="t" className="tag">Tally brief</span>);
  if (showEditor && p.editor) tags.push(<span key="e" className="tag">{p.editor}</span>);
  return <div className="flex flex-wrap gap-1.5">{tags}</div>;
}

export function ProjectCard({ p, now }: { p: Project; now: number }) {
  return (
    <Link
      href={`/projects/${p.id}`}
      className="block border border-line bg-paper p-3 transition-colors hover:border-ink active:bg-soft"
    >
      <div className="text-[13px] font-bold text-mut">
        <PrioDot prio={p.prio} />
        {p.client_name}
        {!p.client_id && <span className="ml-1 text-accent">· needs client</span>}
      </div>
      <h3 className="mt-0.5 mb-1.5 text-[17px] leading-snug font-bold [font-stretch:100%]">{p.title}</h3>
      {p.next_action && <p className="mb-2 line-clamp-3 text-sm">→ {p.next_action}</p>}
      <ProjectTags p={p} now={now} />
    </Link>
  );
}

export function Column({
  title,
  items,
  now,
  tone,
  empty,
}: {
  title: string;
  items: Project[];
  now: number;
  tone?: "red" | "amber";
  empty: string;
}) {
  const border = tone === "red" ? "border-accent text-accent" : tone === "amber" ? "border-amber" : "border-ink";
  return (
    <section aria-label={title}>
      <h2 className={`flex items-baseline justify-between border-t-4 py-2.5 text-xl ${border}`}>
        {title}
        <small className="text-base font-semibold text-mut">{items.length}</small>
      </h2>
      {items.length ? (
        <div className="space-y-2.5">
          {items.map((p) => (
            <ProjectCard key={p.id} p={p} now={now} />
          ))}
        </div>
      ) : (
        <p className="py-2 text-sm text-mut">{empty}</p>
      )}
    </section>
  );
}
