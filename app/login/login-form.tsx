"use client";
import { useActionState, useEffect, useState } from "react";
import { useFormStatus } from "react-dom";
import { sendLink, signInWithGoogle, type LoginState } from "./actions";

const REMEMBER_KEY = "suite004-login-email";

function GoogleButton() {
  const { pending } = useFormStatus();
  return (
    <button className="btn-pri w-full gap-3" disabled={pending}>
      <svg viewBox="0 0 48 48" className="size-5 rounded-full bg-white p-0.5" aria-hidden>
        <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.5l6.7-6.7C35.6 2.4 30.2 0 24 0 14.6 0 6.6 5.4 2.6 13.2l7.8 6.1C12.3 13.6 17.7 9.5 24 9.5z" />
        <path fill="#4285F4" d="M46.1 24.5c0-1.6-.1-3.1-.4-4.5H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.5 5.8c4.4-4 6.8-10 6.8-17.2z" />
        <path fill="#FBBC05" d="M10.4 28.7c-.5-1.4-.8-3-.8-4.7s.3-3.2.8-4.7l-7.8-6.1C1 16.5 0 20.1 0 24s1 7.5 2.6 10.8l7.8-6.1z" />
        <path fill="#34A853" d="M24 48c6.5 0 11.9-2.1 15.9-5.8l-7.5-5.8c-2.1 1.4-4.8 2.3-8.4 2.3-6.3 0-11.7-4.1-13.6-9.8l-7.8 6.1C6.6 42.6 14.6 48 24 48z" />
      </svg>
      {pending ? "Opening Google…" : "Continue with Google"}
    </button>
  );
}

/** Google first; an emailed link as the backup for anyone without a Google work account. */
export function LoginForm({ next }: { next: string }) {
  const [state, action, sending] = useActionState<LoginState, FormData>(sendLink, { status: "idle" });
  const [email, setEmail] = useState("");
  const [wait, setWait] = useState(0);

  // Fill in the last email used on this device.
  useEffect(() => {
    try {
      const saved = localStorage.getItem(REMEMBER_KEY);
      if (saved) setEmail(saved);
    } catch {}
  }, []);

  // After an email goes out: remember the address and start the resend timer.
  useEffect(() => {
    if (state.status !== "sent" || !state.email) return;
    try {
      localStorage.setItem(REMEMBER_KEY, state.email);
    } catch {}
    setWait(state.wait ?? 60);
  }, [state]);

  useEffect(() => {
    if (wait <= 0) return;
    const t = setTimeout(() => setWait((w) => w - 1), 1000);
    return () => clearTimeout(t);
  }, [wait]);

  const sent = state.status === "sent";

  return (
    <div className="mt-7 space-y-5">
      <form action={signInWithGoogle}>
        <input type="hidden" name="next" value={next} />
        <GoogleButton />
      </form>

      <div className="flex items-center gap-3 text-[13px] text-mut">
        <span className="h-px flex-1 bg-line" />
        or get a link by email
        <span className="h-px flex-1 bg-line" />
      </div>

      <form action={action} className="space-y-3">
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
            placeholder="you@suite004.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
            className="field mt-1"
          />
        </label>
        <button className="btn w-full" disabled={sending || wait > 0}>
          {sending ? "Sending…" : wait > 0 ? `Send another link in ${wait}s` : sent ? "Send another link" : "Email me a sign-in link"}
        </button>
      </form>

      {sent && (
        <div role="status" className="rounded-[10px] border border-lpurple/30 bg-purple/10 px-3.5 py-3 text-sm">
          <b className="block text-ink">Check your email</b>
          <span className="text-mut">
            {state.message ?? (
              <>
                We sent a sign-in link to <b className="text-ink">{state.email}</b>. Open it on this device, in this browser. It can
                take a minute; check spam if it&apos;s not there.
              </>
            )}
          </span>
        </div>
      )}
      {state.status === "error" && (
        <p role="alert" className="rounded-lg border border-maroon bg-maroon/30 px-3 py-2 text-sm">
          {state.message}
        </p>
      )}
    </div>
  );
}
