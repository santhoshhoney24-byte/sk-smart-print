import { timingSafeEqual } from "node:crypto";
import { connection } from "next/server";
import { del, list } from "@vercel/blob";
import { getDb } from "@/lib/mongodb";

type FileRef = { url: string };
const urlsOf = (d: { file: FileRef; backFile?: FileRef | null }) => [d.file.url, ...(d.backFile ? [d.backFile.url] : [])];

const BATCH = 100;
const MAX_ORPHAN_PAGES = 20; // bounds one run to 2,000 blobs examined
const ORPHAN_MIN_AGE_MS = 24 * 60 * 60 * 1000; // never touch fresh uploads

function authorised(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) return false;
  const given = Buffer.from(request.headers.get("authorization") ?? "");
  const expected = Buffer.from(`Bearer ${secret}`);
  return given.length === expected.length && timingSafeEqual(given, expected);
}

/**
 * Daily cleanup, called by Vercel Cron (see vercel.json):
 *  1. Delete requests past their expiry date, together with their files.
 *  2. Delete uploaded files that never became a request (abandoned uploads).
 */
export async function GET(request: Request) {
  await connection();
  if (!process.env.CRON_SECRET) {
    return Response.json({ error: "CRON_SECRET is not set" }, { status: 503 });
  }
  if (!authorised(request)) return Response.json({ error: "Unauthorized" }, { status: 401 });

  const db = await getDb();
  const requests = db.collection<{ _id: unknown; file: FileRef; backFile?: FileRef | null }>("printRequests");
  const result = { expiredRequests: 0, orphanFiles: 0, failedDeletes: 0 };

  // 1. Expired requests. Delete the file first; keep the record if that fails
  //    so the next run retries instead of leaking the file.
  for (;;) {
    const batch = await requests
      .find({ expiresAt: { $lt: new Date() } }, { projection: { "file.url": 1, "backFile.url": 1 } })
      .limit(BATCH)
      .toArray();
    if (batch.length === 0) break;

    try {
      await del(batch.flatMap(urlsOf));
    } catch {
      result.failedDeletes += batch.length;
      break;
    }
    const res = await requests.deleteMany({ _id: { $in: batch.map((d) => d._id) } as never });
    result.expiredRequests += res.deletedCount;
    if (batch.length < BATCH) break;
  }

  // 2. Orphans: files in storage that no request points to.
  let cursor: string | undefined;
  for (let page = 0; page < MAX_ORPHAN_PAGES; page++) {
    const listing = await list({ cursor, limit: BATCH });
    const old = listing.blobs.filter(
      (b) => Date.now() - new Date(b.uploadedAt).getTime() > ORPHAN_MIN_AGE_MS,
    );

    if (old.length) {
      const urls = old.map((b) => b.url);
      const refs = await requests
        .find(
          { $or: [{ "file.url": { $in: urls } }, { "backFile.url": { $in: urls } }] },
          { projection: { "file.url": 1, "backFile.url": 1 } },
        )
        .toArray();
      const known = new Set(refs.flatMap(urlsOf));
      const orphans = old.filter((b) => !known.has(b.url));
      if (orphans.length) {
        try {
          await del(orphans.map((b) => b.url));
          result.orphanFiles += orphans.length;
        } catch {
          result.failedDeletes += orphans.length;
        }
      }
    }

    if (!listing.hasMore) break;
    cursor = listing.cursor;
  }

  return Response.json({ ok: true, ...result });
}
