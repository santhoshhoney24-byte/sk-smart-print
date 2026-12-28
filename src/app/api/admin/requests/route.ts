import type { Filter } from "mongodb";
import { requireAdmin } from "@/lib/adminAuth";
import { getDb } from "@/lib/mongodb";

const STATUSES = ["pending", "accepted", "printed", "rejected"];

export async function GET(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;
  const { searchParams } = new URL(request.url);
  const status = searchParams.get("status");
  const q = searchParams.get("q")?.trim();

  const filter: Filter<Record<string, unknown>> = {};
  if (status && STATUSES.includes(status)) filter.status = status;
  if (q) {
    const rx = { $regex: q.slice(0, 60).replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), $options: "i" };
    filter.$or = [{ token: rx }, { "customer.name": rx }, { "customer.phone": rx }];
  }

  const db = await getDb();
  const items = await db
    .collection("printRequests")
    .find(filter, { projection: { "file.url": 0, "backFile.url": 0 } })
    .sort({ createdAt: -1 })
    .limit(200)
    .toArray();

  const startOfDay = new Date();
  startOfDay.setHours(0, 0, 0, 0);
  const [byStatus, printedToday] = await Promise.all([
    db.collection("printRequests").aggregate<{ _id: string; n: number }>([{ $group: { _id: "$status", n: { $sum: 1 } } }]).toArray(),
    db.collection("printRequests").countDocuments({ status: "printed", printedAt: { $gte: startOfDay } }),
  ]);
  const counts = Object.fromEntries(byStatus.map((r) => [r._id, r.n]));

  return Response.json({
    items: items.map((d) => ({ ...d, _id: String(d._id) })),
    counts: {
      pending: counts.pending ?? 0,
      accepted: counts.accepted ?? 0,
      printed: counts.printed ?? 0,
      rejected: counts.rejected ?? 0,
      printedToday,
      total: byStatus.reduce((a, r) => a + r.n, 0),
    },
  });
}
