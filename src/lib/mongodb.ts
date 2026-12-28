import { MongoClient, type Db } from "mongodb";

const uri = process.env.MONGODB_URI;

// Reuse the client across hot reloads (dev) and warm serverless invocations.
const globalForMongo = globalThis as unknown as {
  _mongoClient?: Promise<MongoClient>;
};

export async function getDb(): Promise<Db> {
  if (!uri) throw new Error("MONGODB_URI is not set");
  globalForMongo._mongoClient ??= new MongoClient(uri).connect();
  const client = await globalForMongo._mongoClient;
  return client.db(process.env.MONGODB_DB ?? "sk_smart_print");
}

/** Sequential, human-friendly token: SK-0001, SK-0002, ... */
export async function nextToken(db: Db): Promise<string> {
  const res = await db
    .collection<{ _id: string; seq: number }>("counters")
    .findOneAndUpdate(
      { _id: "printRequests" },
      { $inc: { seq: 1 } },
      { upsert: true, returnDocument: "after" },
    );
  const seq = res?.seq ?? 1;
  return `SK-${String(seq).padStart(4, "0")}`;
}
