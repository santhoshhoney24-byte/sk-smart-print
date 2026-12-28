import { connection } from "next/server";
import { clientIp } from "@/lib/ip";
import { LIMITS } from "@/lib/limits";
import { getDb } from "@/lib/mongodb";
import { hit, tooMany } from "@/lib/rateLimit";
import { DEFAULT_PAUSE_MESSAGE, getIntake } from "@/lib/settings";

// Public: lets the customer page know whether the shop is taking requests.
export async function GET(request: Request) {
  await connection(); // always evaluate at request time, never prerender
  const db = await getDb();
  const limited = await hit(db, `status:${clientIp(request)}`, LIMITS.statusPerIpPerMinute, 60);
  if (!limited.ok) return tooMany(limited.retryAfter);

  const intake = await getIntake(db);
  return Response.json(
    { accepting: !intake.paused, blobMode: process.env.BLOB_READ_WRITE_TOKEN ? "token" : "presigned", message: intake.paused ? (intake.message ?? DEFAULT_PAUSE_MESSAGE) : null },
    { headers: { "Cache-Control": "no-store" } },
  );
}
