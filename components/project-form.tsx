"use client";
import { useActionState, useState } from "react";
import { saveProject, type ActionState } from "@/lib/actions";
import { internalDue, isoToIstParts, istToIso, fmtDue } from "@/lib/rules";
import { STATUSES, type Editor, type Project } from "@/lib/types";

export function ProjectForm({
  project,
  clients,
  editors,
  pms,
}: {
  project?: Project;
  clients: string[];
  editors: Editor[];
  pms: string[];
}) {
  // An older value that isn't on the roster (e.g. "Abhilash, Aryan") stays selectable, so saving never drops it.
  const current = project?.editor ?? "";
  const offRoster = current && !editors.some((e) => e.name === current) ? current : null;
  const [state, action, pending] = useActionState<ActionState, FormData>(saveProject, {});
  const due = isoToIstParts(project?.due_at ?? null);
  const [dueDate, setDueDate] = useState(due.date);
  const [dueTime, setDueTime] = useState(project?.due_time_confirmed ? due.time : "");
  const internal = dueDate ? internalDue(istToIso(dueDate, dueTime || null)) : null;

  return (
    <form action={action} className="space-y-4">
      {project && <input type="hidden" name="id" value={project.id} />}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <label className="label">
          Client
          <input name="client_name" list="dl-clients" required defaultValue={project?.client_name} autoComplete="off" className="field mt-1" />
        </label>
        <label className="label">
          Project
          <input name="title" required defaultValue={project?.title} autoComplete="off" className="field mt-1" />
        </label>
        <label className="label">
          Status
          <select name="status" defaultValue={project?.status ?? "Brief"} className="field mt-1">
            {STATUSES.map((s) => (
              <option key={s}>{s}</option>
            ))}
          </select>
        </label>
        <label className="label">
          Priority
          <select name="prio" defaultValue={project?.prio ?? "med"} className="field mt-1">
            <option value="high">High 🔴</option>
            <option value="med">Medium 🟡</option>
            <option value="low">Low</option>
          </select>
        </label>
        <fieldset className="sm:col-span-2">
          <legend className="label">Client deadline (IST)</legend>
          <div className="mt-1 grid grid-cols-2 gap-3">
            <input name="due_date" type="date" value={dueDate} onChange={(e) => setDueDate(e.target.value)} aria-label="Deadline date" className="field" />
            <input name="due_time" type="time" value={dueTime} onChange={(e) => setDueTime(e.target.value)} aria-label="Deadline time" className="field" />
          </div>
          <p className="mt-1 text-[13px] text-mut">
            {internal
              ? `Internal deadline: ${fmtDue(internal, !!dueTime)}${dueTime ? "" : " (add a time to confirm it)"}`
              : "The internal deadline is set one day earlier."}
          </p>
        </fieldset>
        <label className="label">
          Editor
          <select name="editor" defaultValue={current} className="field mt-1">
            <option value="">Not assigned</option>
            <optgroup label="Editors">
              {editors.filter((e) => !e.freelancer).map((e) => (
                <option key={e.id} value={e.name}>
                  {e.name}
                </option>
              ))}
            </optgroup>
            {editors.some((e) => e.freelancer) && (
              <optgroup label="Freelancers">
                {editors.filter((e) => e.freelancer).map((e) => (
                  <option key={e.id} value={e.name}>
                    {e.name} (freelancer)
                  </option>
                ))}
              </optgroup>
            )}
            {offRoster && (
              <optgroup label="Current (not on the list)">
                <option value={offRoster}>{offRoster}</option>
              </optgroup>
            )}
          </select>
        </label>
        <label className="label">
          PM
          <input name="pm" list="dl-pms" defaultValue={project?.pm ?? "Aravind"} autoComplete="off" className="field mt-1" />
        </label>
        <label className="label">
          Type
          <select name="project_type" defaultValue={project?.project_type ?? ""} className="field mt-1">
            <option value="">Not set</option>
            <option value="motion">Motion graphic</option>
            <option value="cinematic">Cinematic edit</option>
          </select>
        </label>
        <label className="label">
          Sent to client on
          <input name="sent_on" type="date" defaultValue={project?.sent_on ?? ""} className="field mt-1" />
          <span className="mt-1 block font-normal">Starts the "waiting on client" clock</span>
        </label>
        <label className="label sm:col-span-2">
          Next action
          <input name="next_action" defaultValue={project?.next_action ?? ""} placeholder="What happens next, and who does it" autoComplete="off" className="field mt-1" />
        </label>
        <label className="label sm:col-span-2">
          Link (Frame.io, Figma, Drive)
          <input name="link" type="url" inputMode="url" defaultValue={project?.link ?? ""} placeholder="https://" className="field mt-1" />
        </label>
        <label className="label sm:col-span-2">
          Notes
          <textarea name="notes" rows={4} defaultValue={project?.notes ?? ""} className="field mt-1" />
        </label>
        <input type="hidden" name="aspect_ratio" value={project?.aspect_ratio ?? ""} />
      </div>
      <datalist id="dl-clients">{clients.map((c) => <option key={c} value={c} />)}</datalist>
      <datalist id="dl-pms">{pms.map((c) => <option key={c} value={c} />)}</datalist>
      <div className="sticky bottom-[calc(4rem+env(safe-area-inset-bottom))] -mx-4 flex items-center justify-end gap-3 border-t border-line bg-panel/95 px-4 py-3 md:static md:mx-0 md:border-0 md:bg-transparent md:px-0">
        {state.error && <p className="mr-auto text-sm text-accent">{state.error}</p>}
        {state.ok && <p className="mr-auto text-sm text-green">Saved</p>}
        <button className="btn-pri" disabled={pending}>
          {pending ? "Saving…" : project ? "Save changes" : "Create project"}
        </button>
      </div>
    </form>
  );
}
