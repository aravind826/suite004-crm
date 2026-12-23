import type { Metadata } from "next";
import { Column } from "@/components/project-card";
import { getProjects } from "@/lib/data";
import { byDue, recentlyDelivered } from "@/lib/rules";
import { OUR_MOVE, STATUSES } from "@/lib/types";

export const metadata: Metadata = { title: "Status board" };

export default async function Board({ searchParams }: { searchParams: Promise<{ done?: string }> }) {
  const { done } = await searchParams;
  const projects = await getProjects();
  const now = Date.now();
  const statuses = STATUSES.filter((s) => done === "1" || s !== "Delivered");

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <h1 className="text-[32px] md:text-[44px]">Status board</h1>
        <a href={done === "1" ? "/board" : "/board?done=1"} className="btn-sm">
          {done === "1" ? "Hide delivered" : "Show delivered"}
        </a>
      </div>
      {/* Swipe sideways on a phone; columns snap into place. */}
      <div className="scroll-x -mx-4 grid scroll-px-4 auto-cols-[minmax(272px,86vw)] grid-flow-col gap-4 px-4 pb-3 sm:auto-cols-[minmax(272px,1fr)] md:-mx-5 md:scroll-px-5 md:px-5">
        {statuses.map((s) => (
          <div key={s} className="snap-start">
            <Column
              title={s === "Delivered" ? "Delivered (14 days)" : s}
              items={
                s === "Delivered"
                  ? projects.filter((p) => recentlyDelivered(p, 14, now)).sort((a, b) => b.updated_at.localeCompare(a.updated_at))
                  : projects.filter((p) => p.status === s).sort(byDue)
              }
              now={now}
              tone={OUR_MOVE.has(s) ? undefined : s === "With client" || s === "On hold" ? "amber" : undefined}
              empty="Nothing here"
            />
            {s === "Delivered" && (
              <a href="/work" className="mt-1 inline-block text-sm font-bold">
                All delivered work →
              </a>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
