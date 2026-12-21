"use client";
import { useActionState } from "react";
import { sendLink, type LoginState } from "./actions";

export function LoginForm({ next }: { next: string }) {
  const [state, action, pending] = useActionState<LoginState, FormData>(sendLink, { status: "idle" });
  return (
    <form action={action} className="mt-8 space-y-4">
      <input type="hidden" name="next" value={next} />
      <label className="label" htmlFor="email">
        Work email
        <input
          id="email"
          name="email"
          type="email"
          required
          autoComplete="email"
          inputMode="email"
          placeholder="you@editlobby.team"
          className="field mt-1"
        />
      </label>
      <button className="btn-pri w-full" disabled={pending}>
        {pending ? "Sending…" : "Email me a sign-in link"}
      </button>
      {state.message && (
        <p role="status" className={`text-sm ${state.status === "error" ? "text-accent" : "text-mut"}`}>
          {state.message}
        </p>
      )}
      <p className="text-[13px] text-mut">Open the link on this device, in this browser.</p>
    </form>
  );
}
