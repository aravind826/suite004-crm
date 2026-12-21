// Receives Tally "Suite004 Project Brief" responses and turns each into a brief + project.
// Auth: Tally's HMAC signature (Tally-Signature header), checked against TALLY_SIGNING_SECRET.
// verify_jwt must stay OFF for this function: Tally cannot send a Supabase JWT.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "npm:@supabase/supabase-js@2.45.4";

const SECRET = Deno.env.get("TALLY_SIGNING_SECRET") ?? "";
const db = createClient(
  Deno.env.get("SUPABASE_URL")!,
  Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!,
  { auth: { persistSession: false } },
);

const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { "Content-Type": "application/json" } });

async function hmacBase64(secret: string, message: string): Promise<string> {
  const key = await crypto.subtle.importKey(
    "raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"],
  );
  const sig = new Uint8Array(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(message)));
  let bin = "";
  for (const b of sig) bin += String.fromCharCode(b);
  return btoa(bin);
}

// Constant-time string comparison
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

Deno.serve(async (req) => {
  if (req.method !== "POST") return json(405, { error: "POST only" });
  if (!SECRET) return json(503, { error: "Signing secret not configured" });

  const raw = await req.text();
  const given = req.headers.get("tally-signature") ?? "";
  let payload: any;
  try {
    payload = JSON.parse(raw);
  } catch {
    return json(400, { error: "Invalid JSON" });
  }

  // Tally signs the JSON payload; check the raw body and its re-serialised form.
  const ok = given !== "" && (
    safeEqual(given, await hmacBase64(SECRET, raw)) ||
    safeEqual(given, await hmacBase64(SECRET, JSON.stringify(payload)))
  );
  if (!ok) {
    console.warn("tally-intake: signature check failed", given ? "(header present)" : "(no header)");
    return json(401, { error: "Bad signature" });
  }

  if (payload?.eventType && payload.eventType !== "FORM_RESPONSE") {
    return json(200, { ignored: payload.eventType });
  }

  const { data, error } = await db.rpc("ingest_tally", { p: payload });
  if (error) {
    console.error("ingest_tally failed", error.message);
    return json(500, { error: "Could not save the brief" }); // non-2xx -> Tally retries
  }
  return json(200, data);
});
