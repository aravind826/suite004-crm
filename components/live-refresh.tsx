"use client";
import { useEffect, useRef } from "react";
import { useRouter } from "next/navigation";
import { supabaseBrowser } from "@/lib/supabase/client";

/**
 * Keeps every open screen current: re-renders when projects, briefs, reviews or sync runs change
 * (Supabase Realtime), and once a minute so "overdue" and "due today" stay correct.
 */
export function LiveRefresh() {
  const router = useRouter();
  const timer = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    const db = supabaseBrowser();
    const refresh = () => {
      if (timer.current) clearTimeout(timer.current);
      timer.current = setTimeout(() => router.refresh(), 400);
    };
    const channel = db.channel("crm-live");
    for (const table of ["projects", "briefs", "review_queue", "sync_runs", "reply_drafts"]) {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, refresh);
    }
    channel.subscribe();
    const tick = setInterval(() => router.refresh(), 60_000);
    const onFocus = () => document.visibilityState === "visible" && refresh();
    document.addEventListener("visibilitychange", onFocus);
    return () => {
      clearInterval(tick);
      document.removeEventListener("visibilitychange", onFocus);
      if (timer.current) clearTimeout(timer.current);
      db.removeChannel(channel);
    };
  }, [router]);

  return null;
}
