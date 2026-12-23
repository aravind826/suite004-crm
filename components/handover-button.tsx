"use client";
import { useRef, useState } from "react";
import { handoverText } from "@/lib/rules";
import type { Project } from "@/lib/types";

/** Builds tonight's handover in Aravind's email or WhatsApp format, editable before copying. */
export function HandoverButton({ projects }: { projects: Project[] }) {
  const dlg = useRef<HTMLDialogElement>(null);
  const [mode, setMode] = useState<"email" | "wa">("email");
  const [value, setValue] = useState("");
  const [copied, setCopied] = useState(false);

  const open = (m: "email" | "wa") => {
    setMode(m);
    setValue(handoverText(projects, m));
    setCopied(false);
    dlg.current?.showModal();
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(value);
      setCopied(true);
    } catch {
      setCopied(false);
    }
  };

  return (
    <>
      <button type="button" className="btn" onClick={() => open("email")}>
        Copy handover
      </button>
      <dialog
        ref={dlg}
        aria-labelledby="ho-title"
        className="m-auto w-[min(640px,calc(100%-16px))] rounded-2xl border border-line bg-panel p-0 text-ink shadow-2xl backdrop:bg-black/60"
      >
        <div className="flex items-center justify-between border-t-4 border-maroon px-5 pt-4">
          <h2 id="ho-title" className="text-2xl">
            Tonight's handover
          </h2>
          <button type="button" className="size-11 text-2xl" aria-label="Close" onClick={() => dlg.current?.close()}>
            ×
          </button>
        </div>
        <div className="space-y-3 px-5 pt-2 pb-5">
          <div className="flex gap-1.5" role="tablist">
            {(["email", "wa"] as const).map((m) => (
              <button
                key={m}
                type="button"
                role="tab"
                aria-selected={mode === m}
                onClick={() => open(m)}
                className={`min-h-9 border px-3 text-sm font-bold ${mode === m ? "border-purple bg-purple text-paper" : "border-line"}`}
              >
                {m === "email" ? "Email version" : "WhatsApp version"}
              </button>
            ))}
          </div>
          <textarea
            aria-label="Handover text"
            value={value}
            onChange={(e) => setValue(e.target.value)}
            className="field min-h-[50dvh] font-mono text-sm leading-relaxed"
          />
          <div className="flex items-center justify-end gap-3">
            {copied && <span className="text-sm text-green">Copied</span>}
            <button type="button" className="btn-pri" onClick={copy}>
              Copy
            </button>
          </div>
        </div>
      </dialog>
    </>
  );
}
