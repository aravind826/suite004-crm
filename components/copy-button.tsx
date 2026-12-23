"use client";
import { useState } from "react";

/** Copies text to the clipboard. Used for drafted client nudges; nothing is ever sent from the app. */
export function CopyButton({ text, label = "Copy", className = "btn-sm" }: { text: string; label?: string; className?: string }) {
  const [state, setState] = useState<"idle" | "done" | "failed">("idle");
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(text);
      setState("done");
    } catch {
      setState("failed");
    }
    setTimeout(() => setState("idle"), 2500);
  };
  return (
    <button type="button" className={className} onClick={copy} aria-live="polite">
      {state === "done" ? "Copied" : state === "failed" ? "Couldn't copy" : label}
    </button>
  );
}
