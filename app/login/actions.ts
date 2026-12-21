"use server";
import { headers } from "next/headers";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

export interface LoginState {
  status: "idle" | "sent" | "error";
  message?: string;
}

/** Send a sign-in link, but only to emails on the PM/founder allowlist. */
export async function sendLink(_prev: LoginState, form: FormData): Promise<LoginState> {
  const email = String(form.get("email") ?? "").trim().toLowerCase();
  const next = String(form.get("next") ?? "/");
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return { status: "error", message: "Enter a valid email address." };

  const { data: allowed } = await supabaseAdmin().from("team_allowlist").select("email").ilike("email", email).maybeSingle();
  // Same reply either way, so the page doesn't reveal who has access.
  const sent: LoginState = { status: "sent", message: `If ${email} has access, a sign-in link is on its way. Check your inbox.` };
  if (!allowed) return sent;

  const h = await headers();
  const origin = process.env.NEXT_PUBLIC_SITE_URL || `${h.get("x-forwarded-proto") ?? "https"}://${h.get("host")}`;
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const supabase = await supabaseServer();
  const { error } = await supabase.auth.signInWithOtp({
    email,
    options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(safeNext)}`, shouldCreateUser: true },
  });
  if (error) return { status: "error", message: "Couldn't send the link right now. Try again in a minute." };
  return sent;
}

export async function signOut() {
  const supabase = await supabaseServer();
  await supabase.auth.signOut();
}
