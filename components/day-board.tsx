"use client";
import { useState } from "react";
import { Column } from "./project-card";
import type { DayBuckets } from "@/lib/rules";
import type { Project } from "@/lib/types";

const TABS = [
  { key: "overdue", label: "Overdue", tone: "red", empty: "Nothing overdue" },
  { key: "today", label: "Due today", tone: "amber", empty: "Nothing due today" },
  { key: "waiting", label: "Waiting on client", tone: undefined, empty: "No one to chase" },
  { key: "next", label: "Next up", tone: undefined, empty: "Nothing queued" },
] as const;

/** Four columns on desktop, two on tablet, one at a time (with tabs) on a phone. */
export function DayBoard({ buckets, now }: { buckets: DayBuckets<Project>; now: number }) {
  const firstWithItems = TABS.find((t) => buckets[t.key].length > 0)?.key ?? "overdue";
  const [tab, setTab] = useState<(typeof TABS)[number]["key"]>(firstWithItems);

  return (
    <div>
      <div role="tablist" aria-label="My day" className="scroll-x -mx-4 mb-3 flex gap-1.5 px-4 pb-1 md:hidden">
        {TABS.map((t) => {
          const on = t.key === tab;
          const n = buckets[t.key].length;
          return (
            <button
              key={t.key}
              role="tab"
              aria-selected={on}
              onClick={() => setTab(t.key)}
              className={`flex min-h-11 flex-none items-center gap-2 border px-3 text-sm font-bold ${
                on ? "border-purple bg-purple text-paper" : "border-line bg-soft"
              }`}
            >
              {t.label}
              <span className={`rounded-full px-1.5 text-xs ${t.tone === "red" && n > 0 ? "bg-maroon text-ink" : on ? "bg-paper/30" : "bg-soft"}`}>
                {n}
              </span>
            </button>
          );
        })}
      </div>
      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
        {TABS.map((t) => (
          <div key={t.key} className={t.key === tab ? "" : "hidden md:block"}>
            <Column title={t.label} items={buckets[t.key]} now={now} tone={t.tone} empty={t.empty} />
          </div>
        ))}
      </div>
    </div>
  );
}
