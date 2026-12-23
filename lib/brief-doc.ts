import type { Brief, Project } from "./types";

/** A labelled line: renders as "**Label:** text". */
export interface LabelledLine {
  label: string;
  text: string;
}

export interface BriefAsset {
  asset: string;
  /** Link text shown in the table. */
  link: string;
  /** Optional https URL the link text points to. */
  url?: string;
  notes: string;
}

export interface BriefBeat {
  time: string;
  beat: string;
  lines: string;
  footage: string;
}

/**
 * The edit brief a PM writes for a project. Rendered as the "Brief PDF".
 * Text fields accept **bold** and [link text](https://…). Paragraphs are separated by a blank line.
 */
export interface BriefDoc {
  /** e.g. "Rilla · Thrisha". */
  clientLine: string;
  /** YYYY-MM-DD. */
  issued: string;
  /** Free text, e.g. "before 30 Dec" or "31 Dec 2026". */
  due: string;
  overview: string;
  overviewNotes: LabelledLine[];
  assetsIntro: string;
  assets: BriefAsset[];
  assetsNotes: LabelledLine[];
  structureIntro: string;
  beats: BriefBeat[];
  styleIntro: string;
  style: LabelledLine[];
  deliverablesIntro: string;
  deliverables: LabelledLine[];
}

const s = (v: unknown, max = 4000) => (typeof v === "string" ? v.slice(0, max) : "");
const httpsOrEmpty = (v: unknown) => {
  const u = s(v, 2000).trim();
  return /^https:\/\//i.test(u) ? u : "";
};
const list = <T>(v: unknown, map: (x: Record<string, unknown>) => T, max = 40): T[] =>
  Array.isArray(v) ? v.filter((x) => x && typeof x === "object").slice(0, max).map((x) => map(x as Record<string, unknown>)) : [];

/** Coerce anything (stored JSON, form input) into a well-formed BriefDoc. */
export function normalizeBriefDoc(raw: unknown): BriefDoc {
  const r = (raw && typeof raw === "object" ? raw : {}) as Record<string, unknown>;
  const line = (x: Record<string, unknown>): LabelledLine => ({ label: s(x.label, 120), text: s(x.text) });
  return {
    clientLine: s(r.clientLine, 200),
    issued: /^\d{4}-\d{2}-\d{2}$/.test(s(r.issued)) ? s(r.issued) : "",
    due: s(r.due, 120),
    overview: s(r.overview, 8000),
    overviewNotes: list(r.overviewNotes, line),
    assetsIntro: s(r.assetsIntro),
    assets: list(r.assets, (x) => ({ asset: s(x.asset, 200), link: s(x.link, 400), url: httpsOrEmpty(x.url) || undefined, notes: s(x.notes, 1000) })),
    assetsNotes: list(r.assetsNotes, line),
    structureIntro: s(r.structureIntro),
    beats: list(r.beats, (x) => ({ time: s(x.time, 40), beat: s(x.beat, 80), lines: s(x.lines, 2000), footage: s(x.footage, 2000) }), 60),
    styleIntro: s(r.styleIntro),
    style: list(r.style, line),
    deliverablesIntro: s(r.deliverablesIntro),
    deliverables: list(r.deliverables, line),
  };
}

const fmtDate = (ymd: string) =>
  new Intl.DateTimeFormat("en-GB", { day: "numeric", month: "short", year: "numeric", timeZone: "UTC" }).format(new Date(`${ymd}T00:00:00Z`));

const istYmd = (iso: string) =>
  new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Kolkata", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date(iso));

/** Host name for a link's label, e.g. "Frame.io", "Google Docs", "Notion". */
export function linkLabel(url: string): string {
  try {
    const h = new URL(url).hostname.replace(/^www\./, "");
    if (/frame\.io$|f\.io$/.test(h)) return "Frame.io";
    if (h === "docs.google.com") return "Google Docs";
    if (h === "drive.google.com") return "Google Drive";
    if (/notion\.(so|com)$/.test(h)) return "Notion";
    if (/wetransfer\.com$|we\.tl$/.test(h)) return "WeTransfer";
    if (h === "app.milanote.com") return "Milanote";
    if (/dropbox\.com$/.test(h)) return "Dropbox";
    if (/instagram\.com$/.test(h)) return "Instagram";
    if (/youtube\.com$|youtu\.be$/.test(h)) return "YouTube";
    return h;
  } catch {
    return url;
  }
}

/** Pull https links out of a free-text Tally answer. */
function links(text: string | null): string[] {
  return [...new Set((text ?? "").match(/https:\/\/[^\s<>()"']+/gi) ?? [])];
}

/**
 * Starting point for a project's brief: everything the Tally form and the project already know.
 * Used when the PM hasn't written a brief yet, and to pre-fill the brief editor.
 */
export function defaultBriefDoc(project: Project, brief: Brief | null, now: number = Date.now()): BriefDoc {
  const contact = brief?.submitted_name && brief.submitted_name !== project.client_name ? brief.submitted_name : "";
  const assets: BriefAsset[] = [];
  const add = (asset: string, urls: string[], notes: string) =>
    urls.forEach((u, i) => assets.push({ asset: urls.length > 1 ? `${asset} ${i + 1}` : asset, link: linkLabel(u), url: u, notes }));
  add("Raw files", links(brief?.raw_files_url ?? null), "From the client's brief form");
  add("Brand guidelines", links(brief?.brand_guidelines ?? null), "");
  add("References", links(brief?.reference_links ?? null), "Client's references");
  if (project.link) add("Latest version", [project.link], "Most recent cut shared");

  const deliverables: LabelledLine[] = [];
  const kind = brief?.project_type ?? (project.project_type === "motion" ? "Motion graphics" : project.project_type === "cinematic" ? "Cinematic" : null);
  const ratio = brief?.aspect_ratio ?? project.aspect_ratio;
  if (kind || ratio) deliverables.push({ label: "Deliverable", text: [kind, ratio].filter(Boolean).join(", ") });
  if (project.due_at) deliverables.push({ label: "Client deadline", text: `${fmtDate(istYmd(project.due_at))} (IST)` });
  else if (brief?.target_date) deliverables.push({ label: "Client's target date", text: fmtDate(brief.target_date) });

  const overview = [
    `${project.title} for ${project.client_name}${contact ? ` (${contact})` : ""}.`,
    project.next_action ? `**Next step:** ${project.next_action}` : "",
  ]
    .filter(Boolean)
    .join("\n\n");

  return {
    clientLine: [project.client_name, contact].filter(Boolean).join(" · "),
    issued: istYmd(new Date(now).toISOString()),
    due: project.due_at ? fmtDate(istYmd(project.due_at)) : brief?.target_date ? fmtDate(brief.target_date) : "",
    overview,
    overviewNotes: brief?.notes ? [{ label: "Client's notes", text: brief.notes }] : [],
    assetsIntro: "",
    assets,
    assetsNotes: [],
    structureIntro: "",
    beats: [],
    styleIntro: "",
    style: [],
    deliverablesIntro: "",
    deliverables,
  };
}

/** The brief to render: the PM's saved brief if there is one, else the defaults. */
export function briefDocFor(project: Project & { brief_doc?: unknown }, brief: Brief | null, now: number = Date.now()): BriefDoc {
  return project.brief_doc ? normalizeBriefDoc(project.brief_doc) : defaultBriefDoc(project, brief, now);
}

/** Split "**bold** and [link](https://…)" into runs for rendering. Unsafe URLs become plain text. */
export type Run = { text: string; bold?: boolean; href?: string };
export function inlineRuns(text: string): Run[] {
  const out: Run[] = [];
  const re = /\*\*([^*]+)\*\*|\[([^\]]+)\]\((https:\/\/[^)\s]+)\)/g;
  let last = 0;
  let m: RegExpExecArray | null;
  while ((m = re.exec(text))) {
    if (m.index > last) out.push({ text: text.slice(last, m.index) });
    if (m[1] !== undefined) out.push({ text: m[1], bold: true });
    else out.push({ text: m[2], href: m[3] });
    last = re.lastIndex;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

/** File name for the download, e.g. "Suite004 - Rilla Rewind 2026 Edit Brief.pdf". */
export function briefFileName(title: string): string {
  const clean = title.replace(/[^\p{L}\p{N} ._-]+/gu, " ").replace(/\s+/g, " ").trim().slice(0, 80) || "Project";
  return `Suite004 - ${clean} Edit Brief.pdf`;
}
