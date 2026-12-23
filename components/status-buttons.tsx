"use client";
import { useTransition, useState } from "react";
import { setStatus } from "@/lib/actions";
import { STATUSES, type Status } from "@/lib/types";

/** One tap to move a project to a new status. */
export function StatusButtons({ id, current }: { id: string; current: Status }) {
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  return (
    <div>
      <div className="scroll-x -mx-4 flex gap-1.5 px-4 pb-1 md:mx-0 md:flex-wrap md:px-0" role="group" aria-label="Change status">
        {STATUSES.map((s) => (
          <button
            key={s}
            type="button"
            disabled={pending || s === current}
            aria-pressed={s === current}
            onClick={() =>
              start(async () => {
                const r = await setStatus(id, s);
                setError(r.error ?? null);
              })
            }
            className="flex min-h-11 flex-none items-center border border-line px-3 text-sm font-bold rounded-lg aria-pressed:border-purple aria-pressed:bg-purple aria-pressed:text-paper disabled:opacity-100"
          >
            {s}
          </button>
        ))}
      </div>
      {error && <p className="mt-1 text-sm text-accent">{error}</p>}
    </div>
  );
}
