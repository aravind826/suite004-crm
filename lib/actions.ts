"use server";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";
import { istDate, istToIso } from "./rules";
import { runTallySync } from "./sync";
import { STATUSES, type Status } from "./types";
import { normalizeBriefDoc } from "./brief-doc";

export interface ActionState {
  ok?: boolean;
  error?: string;
}

const text = (f: FormData, k: string) => {
  const v = String(f.get(k) ?? "").trim();
  return v === "" ? null : v;
};

async function teamDb() {
  const db = await supabaseServer();
  const { data: isTeam } = await db.rpc("is_team");
  if (isTeam !== true) throw new Error("You don't have access to change projects.");
  return db;
}

/** Stamp today's IST date on a project that has just been delivered and has no delivery date yet. */
async function stampDelivered(db: Awaited<ReturnType<typeof supabaseServer>>, id: string) {
  await db
    .from("projects")
    .update({ delivered_on: istDate(Date.now()) })
    .eq("id", id)
    .eq("status", "Delivered")
    .is("delivered_on", null)
    .is("delivered_month", null);
}

/** Save the PM-written edit brief that the "Brief PDF" download renders. */
export async function saveBriefDoc(projectId: string, raw: unknown): Promise<{ ok?: true; error?: string }> {
  const db = await supabaseServer();
  const doc = normalizeBriefDoc(raw);
  const { error } = await db.from("projects").update({ brief_doc: doc, updated_at: new Date().toISOString() }).eq("id", projectId);
  if (error) return { error: error.message };
  revalidatePath(`/projects/${projectId}`);
  return { ok: true };
}

/** A PM has replied to the client themselves: take the draft off My day. */
export async function markReplied(id: string): Promise<{ ok?: true; error?: string }> {
  const db = await supabaseServer();
  const {
    data: { user },
  } = await db.auth.getUser();
  const { error } = await db
    .from("reply_drafts")
    .update({ status: "done", done_at: new Date().toISOString(), done_by: user?.email ?? null })
    .eq("id", id);
  if (error) return { error: error.message };
  revalidatePath("/");
  return { ok: true };
}

/** Remember that the signed-in PM opened a project, for "Recently visited". */
export async function recordVisit(projectId: string): Promise<void> {
  const db = await supabaseServer();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user?.email) return;
  await db
    .from("project_visits")
    .upsert({ email: user.email, project_id: projectId, visited_at: new Date().toISOString() }, { onConflict: "email,project_id" });
}

/** Create or update a project from the project form. */
export async function saveProject(_prev: ActionState, f: FormData): Promise<ActionState> {
  try {
    const db = await teamDb();
    const id = text(f, "id");
    const status = text(f, "status") as Status | null;
    if (!status || !STATUSES.includes(status)) return { error: "Pick a status." };
    const title = text(f, "title");
    const clientName = text(f, "client_name");
    if (!title || !clientName) return { error: "Client and project name are required." };

    const dueDate = text(f, "due_date");
    const dueTime = text(f, "due_time");
    const link = text(f, "link");
    if (link && !/^https:\/\//i.test(link)) return { error: "Links must start with https://" };

    const { data: client } = await db.from("clients").select("id,name").ilike("name", clientName).maybeSingle();
    const row = {
      client_id: client?.id ?? null,
      client_name: client?.name ?? clientName,
      title,
      status,
      prio: (text(f, "prio") ?? "med") as "high" | "med" | "low",
      project_type: (text(f, "project_type") as "motion" | "cinematic" | null) ?? null,
      aspect_ratio: text(f, "aspect_ratio"),
      due_at: dueDate ? istToIso(dueDate, dueTime) : null,
      due_time_confirmed: !!(dueDate && dueTime),
      sent_on: text(f, "sent_on") ?? (status === "With client" ? istDate(Date.now()) : null),
      editor: text(f, "editor"),
      pm: text(f, "pm"),
      next_action: text(f, "next_action"),
      link,
      notes: text(f, "notes"),
    };

    if (id) {
      const { error } = await db.from("projects").update(row).eq("id", id);
      if (error) return { error: error.message };
      if (status === "Delivered") await stampDelivered(db, id);
    } else {
      const { data, error } = await db.from("projects").insert({ ...row, source: "manual" }).select("id").single();
      if (error) return { error: error.message };
      if (status === "Delivered") await stampDelivered(db, data.id);
      revalidatePath("/", "layout");
      redirect(`/projects/${data.id}`);
    }
    revalidatePath("/", "layout");
    return { ok: true };
  } catch (e) {
    if (e && typeof e === "object" && "digest" in e) throw e; // let redirect() through
    return { error: e instanceof Error ? e.message : "Couldn't save." };
  }
}

/** One-tap status change from a card. */
export async function setStatus(id: string, status: Status): Promise<ActionState> {
  if (!STATUSES.includes(status)) return { error: "Unknown status" };
  const db = await teamDb();
  const patch: Record<string, unknown> = { status };
  if (status === "With client") patch.sent_on = istDate(Date.now());
  const { error } = await db.from("projects").update(patch).eq("id", id);
  if (error) return { error: error.message };
  if (status === "Delivered") await stampDelivered(db, id);
  revalidatePath("/", "layout");
  return { ok: true };
}

export async function markBriefSeen(briefId: string): Promise<void> {
  const db = await teamDb();
  const {
    data: { user },
  } = await db.auth.getUser();
  await db.from("briefs").update({ seen_at: new Date().toISOString(), seen_by: user?.email ?? null }).eq("id", briefId);
  revalidatePath("/", "layout");
}

export async function markAllBriefsSeen(): Promise<void> {
  const db = await teamDb();
  const {
    data: { user },
  } = await db.auth.getUser();
  await db
    .from("briefs")
    .update({ seen_at: new Date().toISOString(), seen_by: user?.email ?? null })
    .is("seen_at", null);
  revalidatePath("/", "layout");
}

/** Assign (or create) the client for an unmatched brief and close its review item. */
export async function assignClient(_prev: ActionState, f: FormData): Promise<ActionState> {
  const projectId = text(f, "project_id");
  const clientName = text(f, "client_name");
  if (!projectId || !clientName) return { error: "Pick or type a client." };
  const db = await teamDb();
  const { error } = await db.rpc("assign_client", {
    p_project_id: projectId,
    p_client_name: clientName,
    p_create: f.get("create") === "on",
  });
  if (error) {
    return {
      error: /not found/i.test(error.message)
        ? `"${clientName}" isn't a client yet. Tick "Add as a new client" to create it.`
        : error.message,
    };
  }
  revalidatePath("/", "layout");
  return { ok: true };
}

/** "Run Tally sync now" button. */
export async function syncNow(): Promise<ActionState> {
  const db = await teamDb();
  const {
    data: { user },
  } = await db.auth.getUser();
  const r = await runTallySync(`manual (${user?.email ?? "unknown"})`);
  revalidatePath("/", "layout");
  return r.ok ? { ok: true } : { error: r.error };
}
