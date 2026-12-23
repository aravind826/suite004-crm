"use client";
import { useState } from "react";
import { CopyButton } from "./copy-button";

/** Editable drafted nudge for a project that's with the client. The PM copies and sends it themselves. */
export function NudgeBox({ initial }: { initial: string }) {
  const [text, setText] = useState(initial);
  return (
    <div className="space-y-2">
      <label className="label" htmlFor="nudge">
        Drafted nudge (edit, copy, then send it yourself)
      </label>
      <textarea id="nudge" className="field min-h-24 w-full py-2" value={text} onChange={(e) => setText(e.target.value)} />
      <CopyButton text={text} label="Copy nudge" />
    </div>
  );
}
