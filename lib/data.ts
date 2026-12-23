import "server-only";
import { cache } from "react";
import { redirect } from "next/navigation";
import { supabaseServer } from "./supabase/server";
import type { ReplyDraft, Brief, Client, Editor, Project, ProjectEvent, ReviewItem, SyncRun } from "./types";

/** Signed-in user + whether they're on the PM/founder allowlist. Redirects to /login if signed out. */
export const getViewer = cache(async () => {
  const db = await supabaseServer();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user) redirect("/login");
  const { data: isTeam } = await db.rpc("is_team");
  return { email: user.email ?? "", isTeam: isTeam === true };
});

export const getProjects = cache(async (): Promise<Project[]> => {
  const db = await supabaseServer();
  const { data, error } = await db.from("projects").select("*").order("due_at", { ascending: true, nullsFirst: false });
  if (error) throw new Error(error.message);
  return (data ?? []) as Project[];
});

export async function getProject(id: string): Promise<Project | null> {
  const db = await supabaseServer();
  const { data } = await db.from("projects").select("*").eq("id", id).maybeSingle();
  return (data as Project) ?? null;
}

export const getClients = cache(async (): Promise<Client[]> => {
  const db = await supabaseServer();
  const { data } = await db.from("clients").select("id,name,aliases,active").order("name");
  return (data ?? []) as Client[];
});

/** Active editors for the dropdown: staff first, then freelancers, A–Z. */
export const getEditors = cache(async (): Promise<Editor[]> => {
  const db = await supabaseServer();
  const { data } = await db
    .from("editors")
    .select("id,name,freelancer,active")
    .eq("active", true)
    .order("freelancer")
    .order("name");
  return (data ?? []) as Editor[];
});

export async function getBriefs(): Promise<(Brief & { project: Pick<Project, "id" | "title" | "client_name" | "client_id" | "due_at" | "status"> | null })[]> {
  const db = await supabaseServer();
  const { data, error } = await db
    .from("briefs")
    .select("*, project:projects(id,title,client_name,client_id,due_at,status)")
    .order("created_at", { ascending: false })
    .limit(200);
  if (error) throw new Error(error.message);
  return (data ?? []) as never;
}

export async function getBriefForProject(projectId: string): Promise<Brief | null> {
  const db = await supabaseServer();
  const { data } = await db.from("briefs").select("*").eq("project_id", projectId).maybeSingle();
  return (data as Brief) ?? null;
}

export async function getEvents(projectId: string): Promise<ProjectEvent[]> {
  const db = await supabaseServer();
  const { data } = await db
    .from("project_events")
    .select("id,project_id,at,source,actor,change")
    .eq("project_id", projectId)
    .order("at", { ascending: false })
    .limit(100);
  return (data ?? []) as ProjectEvent[];
}

export async function getPendingReviews(): Promise<ReviewItem[]> {
  const db = await supabaseServer();
  const { data } = await db
    .from("review_queue")
    .select("id,project_id,kind,reason,evidence,status,created_at")
    .eq("status", "pending")
    .order("created_at", { ascending: false });
  return (data ?? []) as ReviewItem[];
}

export async function getLastSyncRuns(limit = 5): Promise<SyncRun[]> {
  const db = await supabaseServer();
  const { data } = await db
    .from("sync_runs")
    .select("id,source,trigger,started_at,finished_at,ok,found,changes,note,error")
    .eq("source", "tally")
    .order("started_at", { ascending: false })
    .limit(limit);
  return (data ?? []) as SyncRun[];
}

export async function countUnseenBriefs(): Promise<number> {
  const db = await supabaseServer();
  const { count } = await db.from("briefs").select("id", { count: "exact", head: true }).is("seen_at", null);
  return count ?? 0;
}

/** The signed-in PM's most recently opened projects (replaces saved views). */
export async function getRecentVisits(limit = 8): Promise<Pick<Project, "id" | "title" | "client_name" | "status">[]> {
  const db = await supabaseServer();
  const { data } = await db
    .from("project_visits")
    .select("visited_at, project:projects(id,title,client_name,status)")
    .order("visited_at", { ascending: false })
    .limit(limit);
  return ((data ?? []) as unknown as { project: Pick<Project, "id" | "title" | "client_name" | "status"> | null }[])
    .map((r) => r.project)
    .filter((p): p is Pick<Project, "id" | "title" | "client_name" | "status"> => !!p);
}

/** Clients waiting on us, longest wait first. */
export async function getOpenReplies(): Promise<ReplyDraft[]> {
  const db = await supabaseServer();
  const { data } = await db.from("reply_drafts").select("*").eq("status", "open").order("since", { ascending: true, nullsFirst: false });
  return (data ?? []) as ReplyDraft[];
}
