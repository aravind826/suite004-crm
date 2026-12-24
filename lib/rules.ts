// Pure business rules shared by the UI and tests. All display times are IST.
import { OUR_MOVE, type Project } from "./types";

export const TZ = "Asia/Kolkata";
const DAY = 86_400_000;

/** IST calendar date (YYYY-MM-DD) of an instant. */
export function istDate(d: Date | string | number): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit" }).format(
    new Date(d),
  );
}

/** Add whole days to an IST calendar date. */
export function addDays(ymd: string, n: number): string {
  const d = new Date(`${ymd}T12:00:00+05:30`);
  return istDate(d.getTime() + n * DAY);
}

/** Build an ISO instant from an IST date and optional HH:MM time (default end of day). */
export function istToIso(date: string, time?: string | null): string {
  const t = time && /^\d{2}:\d{2}$/.test(time) ? time : "23:59";
  return new Date(`${date}T${t}:00+05:30`).toISOString();
}

/** Split an ISO instant into IST date and HH:MM for form inputs. */
export function isoToIstParts(iso: string | null): { date: string; time: string } {
  if (!iso) return { date: "", time: "" };
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  }).format(new Date(iso));
  return { date: istDate(iso), time: parts };
}

export function isActive(p: Pick<Project, "status">): boolean {
  return p.status !== "Delivered";
}

export function isWaiting(p: Pick<Project, "status">): boolean {
  return p.status === "With client";
}

export function isOverdue(p: Pick<Project, "status" | "due_at">, now: number = Date.now()): boolean {
  return OUR_MOVE.has(p.status) && !!p.due_at && new Date(p.due_at).getTime() < now;
}

/** Internal deadline: one full day before the client deadline. */
export function internalDue(dueIso: string | null): string | null {
  return dueIso ? new Date(new Date(dueIso).getTime() - DAY).toISOString() : null;
}

/** Whole days since an IST date (e.g. sent_on), or null. */
export function daysSince(ymd: string | null, now: number = Date.now()): number | null {
  if (!ymd) return null;
  return Math.floor((Date.parse(istDate(now)) - Date.parse(ymd)) / DAY);
}

/** Human label for a deadline: "Today 6:30 pm", "Tomorrow", "Wed 23 Dec". */
export function fmtDue(iso: string | null, timeConfirmed = true, now: number = Date.now()): string {
  if (!iso) return "";
  const d = istDate(iso);
  const today = istDate(now);
  const day =
    d === today
      ? "Today"
      : d === addDays(today, 1)
        ? "Tomorrow"
        : d === addDays(today, -1)
          ? "Yesterday"
          : new Intl.DateTimeFormat("en-GB", { timeZone: TZ, weekday: "short", day: "numeric", month: "short" }).format(
              new Date(iso),
            );
  if (!timeConfirmed) return day;
  const t = new Intl.DateTimeFormat("en-GB", { timeZone: TZ, hour: "numeric", minute: "2-digit", hour12: true })
    .format(new Date(iso))
    .replace(" ", "");
  return `${day} ${t}`;
}

export function fmtDateTime(iso: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    timeZone: TZ,
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    hour12: true,
  }).format(new Date(iso));
}

const dueMs = (p: Pick<Project, "due_at">) => (p.due_at ? new Date(p.due_at).getTime() : Number.MAX_SAFE_INTEGER);
export const byDue = (a: Pick<Project, "due_at">, b: Pick<Project, "due_at">) => dueMs(a) - dueMs(b);

export interface DayBuckets<P> {
  overdue: P[];
  today: P[];
  waiting: P[];
  next: P[];
}

/** The four My-day columns: overdue, due today, waiting on client, tomorrow and next up. */
export function dayBuckets<P extends Project>(projects: P[], now: number = Date.now()): DayBuckets<P> {
  const t = istDate(now);
  const active = projects.filter(isActive);
  const overdue = active.filter((p) => isOverdue(p, now)).sort(byDue);
  const today = active
    .filter((p) => !isOverdue(p, now) && !isWaiting(p) && p.due_at && istDate(p.due_at) === t)
    .sort(byDue);
  const waiting = active
    .filter(isWaiting)
    .sort((a, b) => (daysSince(b.sent_on, now) ?? -1) - (daysSince(a.sent_on, now) ?? -1));
  const used = new Set([...overdue, ...today, ...waiting].map((p) => p.id));
  const next = active.filter((p) => !used.has(p.id) && p.status !== "On hold").sort(byDue);
  return { overdue, today, waiting, next };
}

/** Emoji status for the handover, in Aravind's format. */
function handoverMark(p: Project, now: number): string {
  const t = istDate(now);
  if (p.status === "Delivered") return "✅";
  if (isOverdue(p, now)) return "overdue 🔴🔴🔴";
  if (!isWaiting(p) && p.due_at && istDate(p.due_at) === t)
    return `due ${fmtDue(p.due_at, p.due_time_confirmed, now).replace("Today ", "").replace("Today", "today")} IST 🔴`;
  if (isWaiting(p)) return "shared ✅, awaiting feedback 🟡";
  return p.prio === "high" ? "🔴" : "🟡";
}

/** End-of-day handover text: "email" (to Prajjwal) or "wa" (Suite004 Core). */
export function handoverText(projects: Project[], mode: "email" | "wa", now: number = Date.now()): string {
  const t = istDate(now);
  const [y, mo, d] = t.split("-");
  const items = projects.filter(
    (p) => (isActive(p) && p.status !== "On hold") || (p.status === "Delivered" && deliveredDate(p) === t),
  );
  const clients = [...new Set(items.map((p) => p.client_name))];
  if (mode === "wa") {
    return [
      `Premium Clients Handover - ${d}/${mo}`,
      ...clients.map(
        (c) =>
          `${c} - ` +
          items
            .filter((p) => p.client_name === c)
            .map((p) => `${p.title} ${handoverMark(p, now)}`)
            .join(", "),
      ),
      "Full handover on email",
    ].join("\n");
  }
  const blocks = clients.map((c) => {
    const lines = items
      .filter((p) => p.client_name === c)
      .sort(byDue)
      .map((p) => {
        const bits = [p.title];
        if (p.editor) bits.push(p.editor);
        if (!isWaiting(p)) bits.push(p.next_action || p.status);
        return `${bits.join(" - ")} ${handoverMark(p, now)}`;
      });
    return [c, ...lines].join("\n");
  });
  return [
    `Premium Clients Handover - ${d}/${mo}/${y.slice(2)}`,
    "",
    "Hi Prajjwal,",
    "",
    "Here's the handover for the active premium clients tonight.",
    "",
    blocks.join("\n\n"),
    "",
    "Thank you!",
  ].join("\n");
}

// ---------- Delivered work, editors and nudges ----------

type DeliveredBits = Pick<Project, "status" | "delivered_on" | "delivered_month" | "source" | "updated_at">;

/**
 * IST date a project was delivered. Tracker imports only count when the sheet had a date:
 * their updated_at is the import time, not the delivery.
 */
export function deliveredDate(p: DeliveredBits): string | null {
  if (p.status !== "Delivered") return null;
  if (p.delivered_on) return p.delivered_on;
  if (p.delivered_month || p.source === "tracker") return null;
  return istDate(p.updated_at);
}

/** YYYY-MM of delivery, or null when the date isn't recorded. */
export function deliveredMonth(p: DeliveredBits): string | null {
  return p.delivered_month ?? deliveredDate(p)?.slice(0, 7) ?? null;
}

export function fmtDay(ymd: string): string {
  return new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(
    new Date(`${ymd}T00:00:00Z`),
  );
}

export function fmtMonth(ym: string | null): string {
  if (!ym) return "Date not recorded";
  return new Intl.DateTimeFormat("en-GB", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${ym}-01T00:00:00Z`));
}

/** "26 Nov 2026", or "November 2026" when only the month is known. */
export function deliveredLabel(p: DeliveredBits): string {
  const d = deliveredDate(p);
  if (d) return fmtDay(d);
  return fmtMonth(deliveredMonth(p));
}

/** Delivered in the last `days` days (by delivery date). */
export function recentlyDelivered(p: DeliveredBits, days = 14, now: number = Date.now()): boolean {
  const d = deliveredDate(p);
  const n = d ? daysSince(d, now) : null;
  return n !== null && n <= days;
}

const EDITOR_ALIAS: Record<string, string> = { div: "Divyansh" };

/** Editor names on a project: "Neel (base cut), Sagar (motion)" → ["Neel", "Sagar"]. */
export function editorNames(editor: string | null): string[] {
  return String(editor ?? "")
    .replace(/\([^)]*\)/g, "")
    .replace(/\[[^\]]*\]/g, "")
    .split(/,|\+|\/|&|\band\b/i)
    .map((s) => s.trim().split(/\s+/)[0])
    .filter(Boolean)
    .map((s) => EDITOR_ALIAS[s.toLowerCase()] ?? s);
}

export function hasEditor(p: Pick<Project, "editor">, name: string): boolean {
  return editorNames(p.editor).some((n) => n.toLowerCase() === name.toLowerCase());
}

/**
 * A drafted follow-up for work that's with the client. It never names editors.
 * The PM copies it and sends it themselves; nothing is sent automatically.
 */
export function nudgeText(p: Pick<Project, "title" | "sent_on">, now: number = Date.now()): string {
  const d = daysSince(p.sent_on, now);
  const when = d === null ? "" : d === 0 ? " earlier today" : d === 1 ? " yesterday" : ` on ${fmtDay(p.sent_on as string)}`;
  return d !== null && d >= 4
    ? `Hi! Following up on ${p.title}, which we shared${when}. Would love to close this out. Any notes for us, or is it good to go?`
    : `Hi! Just checking in on ${p.title}, shared${when}. Any notes, or are we good to go?`;
}

/** PMs always offered in the PM dropdown, even before they have a project. */
export const STANDING_PMS = ["Aravind", "Manvesh"];

/** The PM dropdown: standing PMs first, then anyone else already set as PM on a project. */
export function pmOptions(projectPms: (string | null | undefined)[]): string[] {
  const others = [...new Set(projectPms.filter(Boolean) as string[])].filter((n) => !STANDING_PMS.includes(n)).sort();
  return [...STANDING_PMS, ...others];
}
