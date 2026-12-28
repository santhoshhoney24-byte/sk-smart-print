import { ObjectId } from "mongodb";
import { del } from "@vercel/blob";
import { z } from "zod";
import { requireAdmin } from "@/lib/adminAuth";
import { getDb } from "@/lib/mongodb";

const patchSchema = z.object({
  status: z.enum(["pending", "accepted", "printed", "rejected"]),
  rejectReason: z.string().trim().max(300).nullable().optional(),
});

function toId(id: string) {
  return ObjectId.isValid(id) ? new ObjectId(id) : null;
}

export async function GET(req: Request, ctx: RouteContext<"/api/admin/requests/[id]">) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  const _id = toId((await ctx.params).id);
  if (!_id) return Response.json({ error: "Not found" }, { status: 404 });
  const db = await getDb();
  const doc = await db
    .collection("printRequests")
    .findOne({ _id }, { projection: { "file.url": 0, "backFile.url": 0 } });
  if (!doc) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ ...doc, _id: String(doc._id) });
}

export async function PATCH(req: Request, ctx: RouteContext<"/api/admin/requests/[id]">) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  const _id = toId((await ctx.params).id);
  if (!_id) return Response.json({ error: "Not found" }, { status: 404 });

  const parsed = patchSchema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Invalid body" }, { status: 400 });

  const { status, rejectReason } = parsed.data;
  const now = new Date();
  const set: Record<string, unknown> = { status };
  if (status === "accepted") set.acceptedAt = now;
  if (status === "printed") set.printedAt = now;
  if (status === "rejected") set.rejectReason = rejectReason ?? null;

  const db = await getDb();
  const res = await db.collection("printRequests").updateOne({ _id }, { $set: set });
  if (!res.matchedCount) return Response.json({ error: "Not found" }, { status: 404 });
  return Response.json({ ok: true });
}

export async function DELETE(req: Request, ctx: RouteContext<"/api/admin/requests/[id]">) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  const _id = toId((await ctx.params).id);
  if (!_id) return Response.json({ error: "Not found" }, { status: 404 });
  const db = await getDb();
  const doc = await db.collection("printRequests").findOne({ _id });
  if (!doc) return Response.json({ error: "Not found" }, { status: 404 });
  await del([doc.file.url, ...(doc.backFile ? [doc.backFile.url] : [])]).catch(() => {});
  await db.collection("printRequests").deleteOne({ _id });
  return Response.json({ ok: true });
}
