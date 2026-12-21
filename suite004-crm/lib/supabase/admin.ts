import "server-only";
import { createClient } from "@supabase/supabase-js";
import { env } from "./server";

/**
 * Service-role client. Bypasses row-level security, so use it ONLY in trusted server code:
 * the Tally sync job and the sign-in allowlist check. Never import it into a client component.
 */
export function supabaseAdmin() {
  return createClient(env("NEXT_PUBLIC_SUPABASE_URL"), env("SUPABASE_SERVICE_ROLE_KEY"), {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}
