export const STATUSES = [
  "Brief",
  "In edit",
  "Internal review",
  "With client",
  "Revisions",
  "On hold",
  "Delivered",
] as const;
export type Status = (typeof STATUSES)[number];

/** Statuses where the next move is ours, so a passed deadline means overdue. */
export const OUR_MOVE: ReadonlySet<Status> = new Set(["Brief", "In edit", "Internal review", "Revisions"]);

export type Prio = "high" | "med" | "low";

export interface Project {
  id: string;
  client_id: string | null;
  client_name: string;
  title: string;
  project_type: "motion" | "cinematic" | null;
  aspect_ratio: string | null;
  status: Status;
  prio: Prio;
  due_at: string | null;
  due_time_confirmed: boolean;
  sent_on: string | null;
  editor: string | null;
  pm: string | null;
  next_action: string | null;
  link: string | null;
  notes: string | null;
  source: "board" | "tally" | "whatsapp" | "manual" | "tracker";
  /** Set when delivered: exact date if known, else just the month (YYYY-MM). */
  delivered_on: string | null;
  delivered_month: string | null;
  revision_rounds: number | null;
  /** Further Frame.io links beyond `link`. */
  extra_links: string[];
  /** Row reference in the Premium clients tracker sheet, e.g. "Tiff#8". */
  tracker_ref: string | null;
  /** PM-written edit brief (see lib/brief-doc.ts). Null until someone writes one. */
  brief_doc?: unknown;
  created_at: string;
  updated_at: string;
}

export interface Brief {
  id: string;
  project_id: string;
  response_id: string | null;
  submitted_name: string | null;
  contact: string | null;
  project_type: string | null;
  aspect_ratio: string | null;
  raw_files_url: string | null;
  brand_guidelines: string | null;
  reference_links: string | null;
  notes: string | null;
  target_date: string | null;
  missing: string[];
  created_at: string;
  seen_at: string | null;
  seen_by: string | null;
}

export interface Client {
  id: string;
  name: string;
  aliases: string[];
  active: boolean;
}

export interface Editor {
  id: string;
  name: string;
  freelancer: boolean;
  active: boolean;
}

export interface ProjectEvent {
  id: number;
  project_id: string;
  at: string;
  source: string;
  actor: string | null;
  change: Record<string, unknown>;
}

export interface ReviewItem {
  id: number;
  project_id: string | null;
  kind: string;
  reason: string | null;
  evidence: string | null;
  status: "pending" | "approved" | "rejected";
  created_at: string;
}

export interface SyncRun {
  id: number;
  source: string;
  trigger: string | null;
  started_at: string;
  finished_at: string | null;
  ok: boolean | null;
  found: number | null;
  changes: number | null;
  note: string | null;
  error: string | null;
}

/** A drafted reply for a client who is waiting on us. Written by the hourly WhatsApp check; never sent automatically. */
export interface ReplyDraft {
  id: string;
  client: string;
  chat: string | null;
  since: string | null;
  asked: string | null;
  draft: string;
  owner: string | null;
  project_id: string | null;
  status: "open" | "done";
  done_at: string | null;
  done_by: string | null;
  updated_at: string;
}
