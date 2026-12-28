import { z } from "zod";
import { requireAdmin } from "@/lib/adminAuth";
import { getDb } from "@/lib/mongodb";
import { getIntake } from "@/lib/settings";

const body = z.object({
  paused: z.boolean(),
  message: z.string().trim().max(200).nullable().optional(),
});

export async function GET(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  return Response.json(await getIntake(await getDb()));
}

export async function PUT(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid body" }, { status: 400 });

  const db = await getDb();
  await db.collection<{ _id: string }>("settings").updateOne(
    { _id: "intake" },
    { $set: { paused: parsed.data.paused, message: parsed.data.message || null, updatedAt: new Date() } },
    { upsert: true },
  );
  return Response.json(await getIntake(db));
}
