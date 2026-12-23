"use client";
import Link from "next/link";
import { useState, useTransition } from "react";
import { saveBriefDoc } from "@/lib/actions";
import type {
  BriefAsset,
  BriefBeat,
  BriefDoc,
  LabelledLine,
} from "@/lib/brief-doc";

/** Edit the brief that the "Brief PDF" download renders. Text fields accept **bold** and [text](https://…). */
export function BriefEditor({
  projectId,
  initial,
  saved,
}: {
  projectId: string;
  initial: BriefDoc;
  saved: boolean;
}) {
  const [doc, setDoc] = useState<BriefDoc>(initial);
  const [pending, start] = useTransition();
  const [msg, setMsg] = useState<string | null>(null);
  const set = <K extends keyof BriefDoc>(k: K, v: BriefDoc[K]) =>
    setDoc((d) => ({ ...d, [k]: v }));

  const save = (thenDownload: boolean) =>
    start(async () => {
      setMsg(null);
      const res = await saveBriefDoc(projectId, doc);
      if (res.error) return setMsg(`Couldn't save: ${res.error}`);
      setMsg("Saved");
      if (thenDownload)
        window.location.href = `/projects/${projectId}/brief.pdf`;
    });

  return (
    <div className="space-y-8 pb-24">
      {!saved && (
        <p className="border-l-4 border-amber/70 bg-amber/10 px-3 py-2 text-sm">
          This brief hasn&apos;t been saved yet. It&apos;s pre-filled from the
          client&apos;s Tally form and the project. Add the rest, then save.
        </p>
      )}

      <Section title="Header">
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
          <Field
            label="Client line (e.g. Rilla · Thrisha)"
            value={doc.clientLine}
            onChange={(v) => set("clientLine", v)}
          />
          <label className="block">
            <span className="label">Issued</span>
            <input
              type="date"
              className="field mt-1 w-full"
              value={doc.issued}
              onChange={(e) => set("issued", e.target.value)}
            />
          </label>
          <Field
            label="Due (e.g. before 30 Dec)"
            value={doc.due}
            onChange={(v) => set("due", v)}
          />
        </div>
      </Section>

      <Section title="Overview">
        <Area
          label="Overview (blank line = new paragraph)"
          value={doc.overview}
          onChange={(v) => set("overview", v)}
          rows={4}
        />
        <Lines
          label="Highlighted notes"
          hint="e.g. Biggest change from the plan"
          items={doc.overviewNotes}
          onChange={(v) => set("overviewNotes", v)}
        />
      </Section>

      <Section title="Footage & assets">
        <Area
          label="Intro"
          value={doc.assetsIntro}
          onChange={(v) => set("assetsIntro", v)}
          rows={2}
        />
        <Rows<BriefAsset>
          label="Assets table"
          items={doc.assets}
          onChange={(v) => set("assets", v)}
          blank={{ asset: "", link: "", url: "", notes: "" }}
          fields={[
            { key: "asset", label: "Asset" },
            { key: "link", label: "Link text" },
            { key: "url", label: "URL (https)" },
            { key: "notes", label: "Notes", area: true },
          ]}
        />
        <Lines
          label="Notes under the table"
          hint="e.g. How it was shot"
          items={doc.assetsNotes}
          onChange={(v) => set("assetsNotes", v)}
        />
      </Section>

      <Section title="Structure & script">
        <Area
          label="Intro"
          value={doc.structureIntro}
          onChange={(v) => set("structureIntro", v)}
          rows={3}
        />
        <Rows<BriefBeat>
          label="Script table"
          items={doc.beats}
          onChange={(v) => set("beats", v)}
          blank={{ time: "", beat: "", lines: "", footage: "" }}
          fields={[
            { key: "time", label: "Time (0:00–0:10)" },
            { key: "beat", label: "Beat" },
            { key: "lines", label: "Lines on camera", area: true },
            { key: "footage", label: "Footage / graphics", area: true },
          ]}
        />
      </Section>

      <Section title="Style, music & references">
        <Area
          label="Intro"
          value={doc.styleIntro}
          onChange={(v) => set("styleIntro", v)}
          rows={2}
        />
        <Lines
          label="Bullets"
          hint="e.g. Theme, Camera, Music, References"
          items={doc.style}
          onChange={(v) => set("style", v)}
        />
      </Section>

      <Section title="Deliverables & timeline">
        <Area
          label="Intro"
          value={doc.deliverablesIntro}
          onChange={(v) => set("deliverablesIntro", v)}
          rows={2}
        />
        <Lines
          label="Bullets"
          hint="e.g. Deliverable, Shared to, Timeline"
          items={doc.deliverables}
          onChange={(v) => set("deliverables", v)}
        />
      </Section>

      <p className="text-sm text-mut">
        Tip: write <code>**bold**</code> for bold and{" "}
        <code>[text](https://link)</code> for a link. Empty sections are left
        out of the PDF.
      </p>

      <div className="fixed inset-x-0 bottom-16 z-20 border-t border-line bg-panel/95 backdrop-blur px-4 py-3 md:bottom-0">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-2">
          <button
            type="button"
            className="btn"
            disabled={pending}
            onClick={() => save(false)}
          >
            {pending ? "Saving…" : "Save brief"}
          </button>
          <button
            type="button"
            className="btn-sm"
            disabled={pending}
            onClick={() => save(true)}
          >
            Save and download PDF
          </button>
          <Link href={`/projects/${projectId}`} className="btn-sm">
            Back to project
          </Link>
          {msg && (
            <span
              role="status"
              className={`text-sm ${msg.startsWith("Couldn") ? "text-accent" : "text-green"}`}
            >
              {msg}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}

function Section({
  title,
  children,
}: {
  title: string;
  children: React.ReactNode;
}) {
  return (
    <section className="space-y-3 border-t border-line pt-3">
      <h2 className="text-xl">{title}</h2>
      {children}
    </section>
  );
}

function Field({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <input
        className="field mt-1 w-full"
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function Area({
  label,
  value,
  onChange,
  rows = 3,
}: {
  label: string;
  value: string;
  onChange: (v: string) => void;
  rows?: number;
}) {
  return (
    <label className="block">
      <span className="label">{label}</span>
      <textarea
        className="field mt-1 w-full py-2"
        rows={rows}
        value={value}
        onChange={(e) => onChange(e.target.value)}
      />
    </label>
  );
}

function Lines({
  label,
  hint,
  items,
  onChange,
}: {
  label: string;
  hint: string;
  items: LabelledLine[];
  onChange: (v: LabelledLine[]) => void;
}) {
  return (
    <Rows<LabelledLine>
      label={`${label} (${hint})`}
      items={items}
      onChange={onChange}
      blank={{ label: "", text: "" }}
      fields={[
        { key: "label", label: "Bold label" },
        { key: "text", label: "Text", area: true },
      ]}
    />
  );
}

type FieldDef<T> = { key: keyof T & string; label: string; area?: boolean };

function Rows<T extends object>({
  label,
  items,
  onChange,
  blank,
  fields,
}: {
  label: string;
  items: T[];
  onChange: (v: T[]) => void;
  blank: T;
  fields: FieldDef<T>[];
}) {
  const update = (i: number, k: keyof T, v: string) =>
    onChange(items.map((it, j) => (j === i ? { ...it, [k]: v } : it)));
  const move = (i: number, d: -1 | 1) => {
    const j = i + d;
    if (j < 0 || j >= items.length) return;
    const next = [...items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange(next);
  };
  return (
    <fieldset className="space-y-2">
      <legend className="label">{label}</legend>
      {items.map((it, i) => (
        <div key={i} className="flex gap-2 border border-line p-2">
          <div className="grid min-w-0 flex-1 grid-cols-1 gap-2 sm:grid-cols-[repeat(auto-fit,minmax(160px,1fr))]">
            {fields.map((f) => {
              const v = String((it as Record<string, unknown>)[f.key] ?? "");
              return f.area ? (
                <textarea
                  key={f.key}
                  aria-label={`${f.label}, row ${i + 1}`}
                  placeholder={f.label}
                  className="field min-h-16 w-full py-2"
                  value={v}
                  onChange={(e) => update(i, f.key, e.target.value)}
                />
              ) : (
                <input
                  key={f.key}
                  aria-label={`${f.label}, row ${i + 1}`}
                  placeholder={f.label}
                  className="field w-full"
                  value={v}
                  onChange={(e) => update(i, f.key, e.target.value)}
                />
              );
            })}
          </div>
          <div className="flex flex-none flex-col gap-1">
            <button
              type="button"
              className="btn-sm"
              aria-label={`Move row ${i + 1} up`}
              title="Move up"
              onClick={() => move(i, -1)}
            >
              ↑
            </button>
            <button
              type="button"
              className="btn-sm"
              aria-label={`Move row ${i + 1} down`}
              title="Move down"
              onClick={() => move(i, 1)}
            >
              ↓
            </button>
            <button
              type="button"
              className="btn-sm"
              aria-label={`Remove row ${i + 1}`}
              title="Remove"
              onClick={() => onChange(items.filter((_, j) => j !== i))}
            >
              ✕
            </button>
          </div>
        </div>
      ))}
      <button
        type="button"
        className="btn-sm"
        onClick={() => onChange([...items, { ...blank }])}
      >
        + Add row
      </button>
    </fieldset>
  );
}
