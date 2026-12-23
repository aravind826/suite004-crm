"use client";
import { useEffect } from "react";
import { recordVisit } from "@/lib/actions";

/** Logs a visit after the page shows, so link prefetching never counts as a visit. */
export function RecordVisit({ id }: { id: string }) {
  useEffect(() => {
    recordVisit(id).catch(() => {});
  }, [id]);
  return null;
}
