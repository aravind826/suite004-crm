import { NextResponse, type NextRequest } from "next/server";
import { supabaseAdmin } from "@/lib/supabase/admin";
import { supabaseServer } from "@/lib/supabase/server";

/**
 * Lands here from Google or the emailed sign-in link and swaps the code for a session cookie.
 * Google lets any account through, so the PM/founder allowlist is checked here: anyone not on it
 * is signed out, their stray account removed, and sent back to /login with a plain message.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const next = searchParams.get("next") ?? "/";
  const safeNext = next.startsWith("/") && !next.startsWith("//") ? next : "/";
  const fromGoogle = !!searchParams.get("error") && !code; // e.g. user cancelled on Google's screen

  if (code) {
    const supabase = await supabaseServer();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error && data.user) {
      const { data: isTeam, error: checkError } = await supabase.rpc("is_team");
      if (isTeam === true) return NextResponse.redirect(`${origin}${safeNext}`);
      // Couldn't check: keep the session and let the app's own "No access yet" screen decide.
      if (checkError) return NextResponse.redirect(`${origin}${safeNext}`);

      const email = data.user.email ?? "";
      await supabase.auth.signOut();
      try {
        await supabaseAdmin().auth.admin.deleteUser(data.user.id);
      } catch {
        // Not fatal: without the allowlist the account can't read anything anyway.
      }
      return NextResponse.redirect(`${origin}/login?error=access&email=${encodeURIComponent(email)}`);
    }
  }
  return NextResponse.redirect(`${origin}/login?error=${fromGoogle ? "google-cancelled" : "link"}`);
}
