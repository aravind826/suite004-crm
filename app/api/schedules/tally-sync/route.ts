// Private Vercel Schedule target (see vercel.json): runs at 9:40 AM and 5:30 PM IST.
// It has no public URL; only Vercel's scheduler can invoke it.
import { handleSchedule } from "@vercel/schedules";
import { runTallySync } from "@/lib/sync";

export const dynamic = "force-dynamic";

export const POST = handleSchedule(async (metadata) => {
  const label = metadata.name === "tally-sync-morning" ? "9:40 run" : metadata.name === "tally-sync-evening" ? "5:30 run" : metadata.name;
  const result = await runTallySync(label);
  console.log(`[tally-sync] ${label} ${metadata.executionId}`, JSON.stringify(result));
  if (!result.ok) throw new Error(result.error ?? "Tally sync failed");
});
