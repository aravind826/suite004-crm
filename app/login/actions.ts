"use server";
import { headers } from "next/headers";
import { redirect } from "next/navigation";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export interface LoginState {
  status: "idle" | "sent" | "error";
  message?: string;
  /** The address the email went to (shown after sending). */
  email?: string;
  /** Seconds before another email can be sent. */
  wait?: number;
}

/** Supabase's own minimum gap between sign-in emails to one address. */
const RESEND_GAP = 60;

/** The site's own address. Trailing slashes trimmed so links never become ".app//auth/callback". */
async function siteOrigin(): Promise<string> {
  const h = await headers();
  return (process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`).replace(/\/+$/, "");
}

const cleanEmail = (v: FormDataEntryValue | null) => String(v ?? "").trim().toLowerCase();
const safePath = (v: FormDataEntryValue | null) => {
  const next = String(v ?? "/");
  return next.startsWith("/") && !next.startsWith("//") ? next : "/";
};

/**
 * Email a sign-in link (the backup to Google), but only to addresses on the PM/founder allowlist.
 * It's an internal tool, so we say plainly when an address isn't on the list.
 */
export async function sendLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = cleanEmail(form.get("email"));
  const next = safePath(form.get("next"));
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { status: "error", message: "That doesn't look like an email address." };

  const { data: allowed } = await supabaseAdmin().from("team_allowlist").select("email").ilike("email", email).maybeSingle();
  if (!allowed)
    return {
      status: "error",
      message: `${email} isn't on the Suite004 access list. Ask Aravind to add you, or try your other work email.`,
    };

  const origin = await siteOrigin();
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: true },
  });

  if (error) {
    const limited = error.status === 429 || /rate limit|only request this after/i.test(error.message);
    if (limited) {
      const secs = Number(error.message.match(/after (\d+) seconds?/i)?.[1]) || RESEND_GAP;
      return {
        status: "sent",
        email,
        wait: secs,
        message: `An email was sent to ${email} a moment ago. Use the link in it, or wait ${secs}s to send another.`,
      };
    }
    return { status: "error", message: "Couldn't send the email right now. Try again in a minute." };
  }
  return { status: "sent", email, wait: RESEND_GAP };
}

/** "Continue with Google": off to Google, back via /auth/callback, which enforces the allowlist. */
export async function signInWithGoogle(form: FormData) {
  const next = safePath(form.get("next"));
  const supabase = await supabaseServer();
  const { data, error } = await supabase.auth.signInWithOAuth({
    provider: "google",
    options: {
      redirectTo: `${await siteOrigin()}/auth/callback?next=${encodeURIComponent(next)}`,
      queryParams: { prompt: "select_account" },
    },
  });
  if (error || !data.url) redirect(`/login?error=google${next !== "/" ? `&next=${encodeURIComponent(next)}` : ""}`);
  redirect(data.url);
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
}
