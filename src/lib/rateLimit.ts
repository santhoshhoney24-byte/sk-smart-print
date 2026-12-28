import type { Db } from "mongodb";

type Counter = { _id: string; count: number; expiresAt: Date };

let indexReady: Promise<unknown> | null = null;
function ensureIndex(db: Db) {
  indexReady ??= db
    .collection("rateLimits")
    .createIndex({ expiresAt: 1 }, { expireAfterSeconds: 0 })
    .catch(() => {
      indexReady = null;
    });
  return indexReady;
}

/**
 * Fixed-window counter stored in MongoDB (works across serverless instances).
 * Increments first, then compares, so concurrent requests can't slip past.
 * `cost` lets the same helper count bytes instead of requests.
 */
export async function hit(
  db: Db,
  key: string,
  limit: number,
  windowSeconds: number,
  cost = 1,
): Promise<{ ok: boolean; retryAfter: number }> {
  await ensureIndex(db);
  const windowMs = windowSeconds * 1000;
  const windowId = Math.floor(Date.now() / windowMs);
  const _id = `${key}:${windowId}`;
  const expiresAt = new Date((windowId + 1) * windowMs + 60_000);
  const col = db.collection<Counter>("rateLimits");

  const run = () =>
    col.findOneAndUpdate(
      { _id },
      { $inc: { count: cost }, $setOnInsert: { expiresAt } },
      { upsert: true, returnDocument: "after" },
    );

  let doc;
  try {
    doc = await run();
  } catch (e) {
    // Two first-hits can race on the upsert; the loser just retries.
    if ((e as { code?: number }).code === 11000) doc = await run();
    else throw e;
  }

  const ok = (doc?.count ?? 1) <= limit;
  const retryAfter = Math.max(1, Math.ceil(((windowId + 1) * windowMs - Date.now()) / 1000));
  return { ok, retryAfter };
}

export function tooMany(retryAfter: number, message = "Too many requests. Please try again later.") {
  return Response.json(
    { error: message },
    { status: 429, headers: { "Retry-After": String(retryAfter) } },
  );
}
