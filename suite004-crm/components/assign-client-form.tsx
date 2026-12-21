"use client";
import { useActionState } from "react";
import { assignClient, type ActionState } from "@/lib/actions";

export function AssignClientForm({ projectId, suggestion, clients }: { projectId: string; suggestion: string; clients: string[] }) {
  const [state, action, pending] = useActionState<ActionState, FormData>(assignClient, {});
  if (state.ok) return <p className="text-sm text-green">Client assigned</p>;
  const listId = `dl-assign-${projectId}`;
  return (
    <form action={action} className="space-y-2">
      <input type="hidden" name="project_id" value={projectId} />
      <div className="flex gap-2">
        <input
          name="client_name"
          list={listId}
          required
          defaultValue={clients.includes(suggestion) ? suggestion : ""}
          placeholder="Client name"
          aria-label="Client"
          className="field"
        />
        <button className="btn flex-none" disabled={pending}>
          {pending ? "Saving…" : "Assign"}
        </button>
      </div>
      <datalist id={listId}>{clients.map((c) => <option key={c} value={c} />)}</datalist>
      <label className="flex min-h-9 items-center gap-2 text-sm">
        <input type="checkbox" name="create" className="size-5" /> Add as a new client if it isn't on the list
      </label>
      {state.error && <p className="text-sm text-accent">{state.error}</p>}
    </form>
  );
}
