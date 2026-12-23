"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { markReplied } from "@/lib/actions";
import type { ReplyDraft } from "@/lib/types";
import { CopyButton } from "./copy-button";

function waited(since: string | null, now: number): string | null {
  if (!since) return null;
  const m = Math.max(0, Math.round((now - new Date(since).getTime()) / 60000));
  if (m < 60) return `${m} min`;
  if (m < 1440) return `${Math.floor(m / 60)}h${m % 60 ? ` ${m % 60}m` : ""}`;
  return `${Math.floor(m / 1440)}d`;
}

/** One client waiting on us: what they asked, an editable reply draft, copy and "mark replied". */
export function ReplyCard({ r, now, projectExists }: { r: ReplyDraft; now: number; projectExists: boolean }) {
  const [text, setText] = useState(r.draft);
  const [pending, start] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const w = waited(r.since, now);
  return (
    <li className="flex flex-col gap-2 rounded-[14px] border border-maroon/90 bg-gradient-to-b from-maroon/30 to-maroon/5 p-4">
      <div className="flex justify-between gap-2 text-[13px] font-bold text-mut">
        <span className="min-w-0 truncate">
          {r.client}
          {r.chat ? ` · ${r.chat}` : ""}
        </span>
        {w && <span className="flex-none text-accent">waiting {w}</span>}
      </div>
      {r.asked && <p className="leading-snug font-bold">{r.asked}</p>}
      <textarea
        aria-label={`Reply draft for ${r.client}`}
        className="field min-h-28 w-full py-2 text-[15px] leading-snug"
        value={text}
        onChange={(e) => setText(e.target.value)}
      />
      {r.owner && r.owner !== "Aravind" && <p className="text-[13px] text-mut">Suggested owner: {r.owner}</p>}
      <div className="flex flex-wrap gap-2">
        <CopyButton text={text} label="Copy reply" className="btn-cream" />
        <button
          type="button"
          className="btn-sm"
          disabled={pending}
          onClick={() =>
            start(async () => {
              const res = await markReplied(r.id);
              if (res.error) setError(res.error);
            })
          }
        >
          {pending ? "Saving…" : "Mark replied"}
        </button>
        {r.project_id && projectExists && (
          <Link href={`/projects/${r.project_id}`} className="btn-sm">
            Open project
          </Link>
        )}
      </div>
      {error && <p className="text-sm text-accent">Couldn&apos;t save: {error}</p>}
    </li>
  );
}
