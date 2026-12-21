import "server-only";
import { supabaseAdmin } from "./supabase/admin";
import { fetchSubmissions, toIngestPayload } from "./tally";

export interface SyncResult {
  ok: boolean;
  found: number;
  created: number;
  duplicates: number;
  error?: string;
  runId?: number;
}

/**
 * Pull Tally submissions since the last successful sync (minus a 1-hour overlap) and save each
 * through ingest_tally(). Safe to run any number of times: duplicates are skipped by the database.
 */
export async function runTallySync(trigger: string): Promise<SyncResult> {
  const db = supabaseAdmin();
  const formId = process.env.TALLY_FORM_ID || "0VMpOj";
  const apiKey = process.env.TALLY_API_KEY;

  const { data: run } = await db
    .from("sync_runs")
    .insert({ source: "tally", trigger })
    .select("id")
    .single();
  const runId = run?.id as number | undefined;

  const finish = async (r: SyncResult) => {
    if (runId) {
      await db
        .from("sync_runs")
        .update({
          finished_at: new Date().toISOString(),
          ok: r.ok,
          found: r.found,
          changes: r.created,
          note: r.ok ? `${r.created} new, ${r.duplicates} already in` : null,
          error: r.error ?? null,
        })
        .eq("id", runId);
    }
    return { ...r, runId };
  };

  if (!apiKey) return finish({ ok: false, found: 0, created: 0, duplicates: 0, error: "TALLY_API_KEY is not set" });

  try {
    const { data: last } = await db
      .from("sync_runs")
      .select("started_at")
      .eq("source", "tally")
      .eq("ok", true)
      .order("started_at", { ascending: false })
      .limit(1)
      .maybeSingle();
    const since = last?.started_at ? new Date(new Date(last.started_at).getTime() - 3_600_000) : undefined;

    const { questions, submissions } = await fetchSubmissions(formId, apiKey, since);
    let created = 0;
    let duplicates = 0;
    for (const s of submissions) {
      if (!s.isCompleted) continue;
      const { data, error } = await db.rpc("ingest_tally", { p: toIngestPayload(questions, s) });
      if (error) throw new Error(`Saving submission ${s.id} failed: ${error.message}`);
      if ((data as { duplicate?: boolean })?.duplicate) duplicates++;
      else created++;
    }
    return finish({ ok: true, found: submissions.length, created, duplicates });
  } catch (e) {
    return finish({ ok: false, found: 0, created: 0, duplicates: 0, error: e instanceof Error ? e.message : String(e) });
  }
}
