"use client";
import Link from "next/link";
import { useState } from "react";
import { CopyButton } from "./copy-button";
import { daysSince, fmtDay, fmtDue, isOverdue, isWaiting, istDate, nudgeText, type DayBuckets } from "@/lib/rules";
import type { Project } from "@/lib/types";

type Kind = "overdue" | "today" | "waiting" | "next";
type Item = { p: Project; kind: Kind };

const NEXT_LIMIT = 8;

/** Status chip in the option D style: overdue in maroon, in edit in pale green, with client in purple outline. */
export function StatusChip({ p, now }: { p: Project; now: number }) {
  if (isOverdue(p, now)) return <span className="tag-red h-6">Overdue</span>;
  if (isWaiting(p)) return <span className="tag-amber h-6">With client</span>;
  if (p.status === "In edit" || p.status === "Revisions") return <span className="tag-green h-6">{p.status}</span>;
  if (p.status === "Delivered") return <span className="tag-olive h-6">Delivered</span>;
  return <span className="tag h-6">{p.status}</span>;
}

function whenLine(p: Project, kind: Kind, now: number): { text: string; hot: boolean } {
  if (kind === "overdue") return { text: `Client deadline passed · ${fmtDue(p.due_at, p.due_time_confirmed, now)}`, hot: true };
  if (kind === "waiting") {
    const d = daysSince(p.sent_on, now);
    if (d === null) return { text: "Awaiting feedback", hot: false };
    if (d === 0) return { text: "Shared today · awaiting feedback", hot: false };
    return { text: d >= 2 ? `No reply for ${d} days · nudge` : `Shared ${fmtDay(p.sent_on as string)} · waiting`, hot: d >= 2 };
  }
  if (p.due_at) return { text: `Due ${fmtDue(p.due_at, p.due_time_confirmed, now)}${p.due_time_confirmed ? "" : " · time?"}`, hot: kind === "today" };
  return { text: "No deadline set", hot: false };
}

/**
 * My day in the option D layout: a numbered queue on the left and the selected project on the right.
 * On phones and tablets each card simply opens the project page.
 */
export function DayQueue({ buckets, now }: { buckets: DayBuckets<Project>; now: number }) {
  const items: Item[] = [
    ...buckets.overdue.map((p) => ({ p, kind: "overdue" as const })),
    ...buckets.today.map((p) => ({ p, kind: "today" as const })),
    ...buckets.waiting.map((p) => ({ p, kind: "waiting" as const })),
    ...buckets.next.slice(0, NEXT_LIMIT).map((p) => ({ p, kind: "next" as const })),
  ];
  const [sel, setSel] = useState<string | null>(items[0]?.p.id ?? null);
  const selected = items.find((i) => i.p.id === sel) ?? items[0];
  const more = buckets.next.length - NEXT_LIMIT;

  if (!items.length) return <p className="card p-5 text-mut">Nothing on the queue. Enjoy the quiet.</p>;

  return (
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-[minmax(0,560px)_minmax(0,1fr)]">
      <ol className="space-y-3" aria-label="Up next">
        {items.map(({ p, kind }, n) => {
          const w = whenLine(p, kind, now);
          const on = selected?.p.id === p.id;
          return (
            <li key={p.id}>
              <Link
                href={`/projects/${p.id}`}
                onClick={(e) => {
                  if (window.matchMedia("(min-width: 1024px)").matches) {
                    e.preventDefault();
                    setSel(p.id);
                  }
                }}
                aria-current={on ? "true" : undefined}
                className={`card flex flex-col gap-2 px-4 py-3.5 transition-colors hover:border-lpurple/60 ${
                  on ? "lg:border-purple lg:bg-purple/10 lg:shadow-[0_0_0_3px_rgb(160_146_197/0.18)]" : ""
                }`}
              >
                <span className="flex items-center gap-2">
                  <span className="inline-flex size-[22px] items-center justify-center rounded-full bg-soft text-[11px] font-bold text-mut">
                    {n + 1}
                  </span>
                  <StatusChip p={p} now={now} />
                  {p.prio === "high" && <span className="tag h-6 text-accent">High</span>}
                  <span className="ml-auto rounded-[7px] border border-olive/60 px-2.5 py-1 text-xs font-semibold text-lgreen">
                    {kind === "waiting" && (daysSince(p.sent_on, now) ?? 0) >= 2 ? "Nudge" : "Open"}
                  </span>
                </span>
                <span className="font-display text-[21px] leading-tight font-semibold md:text-[23px]">{p.title}</span>
                <span className="flex flex-wrap gap-x-2.5 gap-y-1 text-[13px] text-mut">
                  <span>{p.client_name}</span>
                  {!p.client_id && <span className="text-accent">needs client</span>}
                  {p.editor && (
                    <>
                      <span className="opacity-50">|</span>
                      <span>✎ {p.editor}</span>
                    </>
                  )}
                </span>
                <span className={`text-xs font-semibold ${w.hot ? "text-accent" : "text-mut"}`}>{w.text}</span>
              </Link>
            </li>
          );
        })}
        {more > 0 && (
          <li>
            <Link href="/board" className="btn-sm w-full justify-center">
              {more} more queued · open the board
            </Link>
          </li>
        )}
      </ol>
      {selected && <Detail item={selected} now={now} />}
    </div>
  );
}

function Detail({ item: { p, kind }, now }: { item: Item; now: number }) {
  const frame = p.link && /^https:\/\//i.test(p.link) ? p.link : null;
  const waitDays = daysSince(p.sent_on, now);
  const chips = [
    p.project_type && (p.project_type === "motion" ? "▦ Motion" : "▦ Cinematic"),
    p.aspect_ratio,
    p.due_at && `◷ ${kind === "overdue" ? "Was due" : "Due"} ${fmtDue(p.due_at, p.due_time_confirmed, now)}`,
    p.sent_on && `⇪ Shared ${fmtDay(p.sent_on)}${waitDays !== null && waitDays > 0 ? ` · ${waitDays}d ago` : ""}`,
  ].filter(Boolean) as string[];
  const facts: [string, string, string][] = [
    ["≡", "Status", p.status],
    ["⚑", "Priority", p.prio === "high" ? "High" : p.prio === "med" ? "Medium" : "Low"],
    ["↺", "Revision rounds", String(p.revision_rounds ?? 0)],
  ];
  const roles: [string, string, string][] = [
    ["◯", "Client", p.client_name],
    ["✎", "Editor", p.editor ?? "Not assigned"],
    ["◇", "PM", p.pm ?? "—"],
  ];

  return (
    <aside aria-label="Selected project" className="card hidden self-start p-6 lg:sticky lg:top-4 lg:block">
      <div className="flex flex-wrap items-center gap-2">
        <StatusChip p={p} now={now} />
        <span className="ml-auto flex flex-wrap gap-2">
          {frame && (
            <a href={frame} target="_blank" rel="noreferrer" className="btn-sm">
              ⇪ Frame.io
            </a>
          )}
          <a href={`/projects/${p.id}/brief.pdf`} className="btn-sm">
            ⤓ Brief PDF
          </a>
          <Link href={`/projects/${p.id}#edit`} className="btn-sm">
            ✎ Edit
          </Link>
          <Link href={`/projects/${p.id}`} className="btn-cream">
            Open project →
          </Link>
        </span>
      </div>
      <h2 className="mt-4 text-[34px] leading-[1.08]">{p.title}</h2>
      <p className="mt-1 text-mut">{p.client_name}</p>
      {chips.length > 0 && (
        <div className="mt-4 flex flex-wrap gap-2">
          {chips.map((c) => (
            <span key={c} className="rounded-lg border border-line bg-paper/50 px-2.5 py-1 text-[13px]">
              {c}
            </span>
          ))}
        </div>
      )}
      {(p.next_action || isWaiting(p)) && (
        <p className="mt-4 rounded-[10px] border border-lpurple/30 bg-purple/10 px-3.5 py-2.5 text-sm">
          {p.next_action ? `→ ${p.next_action}` : `··· Waiting on ${p.client_name}'s feedback`}
        </p>
      )}

      <div className="mt-6 grid gap-6 xl:grid-cols-2">
        <section>
          <h3 className="mb-2 font-sans text-[13px] font-bold tracking-[0.08em] text-mut uppercase">About the project</h3>
          <dl className="divide-y divide-line rounded-xl border border-line">
            {facts.map(([icon, k, v]) => (
              <div key={k} className="flex items-center gap-3 px-3.5 py-2.5 text-sm">
                <span aria-hidden className="w-4 text-center text-mut">{icon}</span>
                <dt className="text-mut">{k}</dt>
                <dd className="ml-auto font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
        <section>
          <h3 className="mb-2 font-sans text-[13px] font-bold tracking-[0.08em] text-mut uppercase">Assigned roles</h3>
          <dl className="divide-y divide-line rounded-xl border border-line">
            {roles.map(([icon, k, v]) => (
              <div key={k} className="flex items-center gap-3 px-3.5 py-2.5 text-sm">
                <span aria-hidden className="w-4 text-center text-mut">{icon}</span>
                <dt className="text-mut">{k}</dt>
                <dd className="ml-auto truncate font-semibold">{v}</dd>
              </div>
            ))}
          </dl>
        </section>
      </div>

      {isWaiting(p) && (
        <section className="mt-6">
          <h3 className="mb-2 font-sans text-[13px] font-bold tracking-[0.08em] text-mut uppercase">
            Drafted nudge (copy, then send it yourself)
          </h3>
          <p className="rounded-[10px] border border-line bg-paper/55 px-3.5 py-2.5 text-sm whitespace-pre-line">{nudgeText(p, now)}</p>
          <div className="mt-2">
            <CopyButton text={nudgeText(p, now)} label="Copy nudge" className="btn-cream" />
          </div>
        </section>
      )}
      {p.due_at && istDate(p.due_at) === istDate(now) && !isWaiting(p) && (
        <p className="mt-6 text-sm font-semibold text-amber">Due today.</p>
      )}
    </aside>
  );
}
