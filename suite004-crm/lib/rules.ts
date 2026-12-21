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
    (p) =>
      (isActive(p) && p.status !== "On hold") || (p.status === "Delivered" && istDate(p.updated_at) === t),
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
