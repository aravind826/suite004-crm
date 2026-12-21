"use client";
import { useState, useTransition } from "react";
import { syncNow } from "@/lib/actions";

export function SyncButton() {
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);
  return (
    <div className="flex flex-wrap items-center gap-3">
      <button
        type="button"
        className="btn"
        disabled={pending}
        onClick={() =>
          start(async () => {
            const r = await syncNow();
            setMsg(r.ok ? { ok: true, text: "Tally checked" } : { ok: false, text: r.error ?? "Sync failed" });
          })
        }
      >
        {pending ? "Checking Tally…" : "Run Tally sync now"}
      </button>
      {msg && <span className={`text-sm ${msg.ok ? "text-green" : "text-accent"}`}>{msg.text}</span>}
    </div>
  );
}
