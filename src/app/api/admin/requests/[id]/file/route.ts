import { ObjectId } from "mongodb";
import { get } from "@vercel/blob";
import { requireAdmin } from "@/lib/adminAuth";
import { getDb } from "@/lib/mongodb";

// Streams the private blob to the admin page (same-origin, so it can be
// rendered and printed).
export async function GET(req: Request, ctx: RouteContext<"/api/admin/requests/[id]/file">) {
  const denied = await requireAdmin(req);
  if (denied) return denied;
  const { id } = await ctx.params;
  if (!ObjectId.isValid(id)) return new Response("Not found", { status: 404 });

  const db = await getDb();
  const doc = await db
    .collection("printRequests")
    .findOne({ _id: new ObjectId(id) }, { projection: { file: 1, backFile: 1 } });
  if (!doc) return new Response("Not found", { status: 404 });

  const wantBack = new URL(req.url).searchParams.get("side") === "back";
  const file = wantBack ? doc.backFile : doc.file;
  if (!file) return new Response("Not found", { status: 404 });

  const result = await get(file.url, { access: "private" });
  if (!result || result.statusCode !== 200) return new Response("File missing", { status: 404 });

  return new Response(result.stream, {
    headers: {
      "Content-Type": file.mimeType,
      "Content-Disposition": `inline; filename*=UTF-8''${encodeURIComponent(file.originalName)}`,
      "Cache-Control": "private, no-store",
    },
  });
}
