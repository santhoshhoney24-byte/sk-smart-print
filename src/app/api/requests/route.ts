import { del, head } from "@vercel/blob";
import { clientIp } from "@/lib/ip";
import { DAY, HOUR, LIMITS } from "@/lib/limits";
import { getDb, nextToken } from "@/lib/mongodb";
import { ACCEPTED_TYPES, MAX_FILE_BYTES, createRequestSchema } from "@/lib/options";
import { hit, tooMany } from "@/lib/rateLimit";
import { DEFAULT_PAUSE_MESSAGE, getIntake } from "@/lib/settings";

const RETENTION_DAYS = Number(process.env.RETENTION_DAYS ?? 7);

export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > LIMITS.maxJsonBodyBytes) {
    return Response.json({ error: "Request too large" }, { status: 413 });
  }

  let json: unknown;
  try {
    json = await request.json();
  } catch {
    return Response.json({ error: "Invalid JSON" }, { status: 400 });
  }

  // Honeypot: real users never see or fill this field; bots do.
  if (typeof json === "object" && json && (json as { website?: unknown }).website) {
    return Response.json({ token: "SK-0000" }, { status: 201 }); // pretend success
  }

  const parsed = createRequestSchema.safeParse(json);
  if (!parsed.success) {
    return Response.json({ error: "Please check the form and try again." }, { status: 400 });
  }
  const { customer, file, backFile, options } = parsed.data;
  const files = backFile ? [file, backFile] : [file];

  // Only accept files that were uploaded to our Vercel Blob store.
  if (files.some((f) => !new URL(f.url).hostname.endsWith(".blob.vercel-storage.com"))) {
    return Response.json({ error: "Invalid file URL" }, { status: 400 });
  }

  const db = await getDb();
  const discard = () => del(files.map((f) => f.url)).catch(() => {});

  const intake = await getIntake(db);
  if (intake.paused) {
    await discard();
    return Response.json({ error: intake.message ?? DEFAULT_PAUSE_MESSAGE, paused: true }, { status: 503 });
  }

  // --- abuse limits -------------------------------------------------------
  const ip = clientIp(request);
  const phone = customer.phone.replace(/\D/g, "");
  const checks = await Promise.all([
    hit(db, `req:ip:h:${ip}`, LIMITS.requestsPerIpPerHour, HOUR),
    hit(db, `req:ip:d:${ip}`, LIMITS.requestsPerIpPerDay, DAY),
    hit(db, `req:phone:${phone}`, LIMITS.requestsPerPhonePerDay, DAY),
    hit(db, "req:global", LIMITS.requestsGlobalPerDay, DAY),
  ]);
  const blocked = checks.find((c) => !c.ok);
  if (blocked) {
    await discard();
    return tooMany(blocked.retryAfter, "You've sent too many requests. Please try again later.");
  }

  const pending = await db.collection("printRequests").countDocuments({ status: "pending" });
  if (pending >= LIMITS.maxPendingRequests) {
    await discard();
    return Response.json(
      { error: "The shop has a lot of requests waiting. Please try again a bit later." },
      { status: 503 },
    );
  }

  // Don't trust the sizes the browser reports: ask the storage what's really there.
  let real;
  try {
    real = await Promise.all(files.map((f) => head(f.url)));
  } catch {
    return Response.json({ error: "Uploaded file not found. Please upload it again." }, { status: 400 });
  }
  if (
    real.some(
      (r) => r.size > MAX_FILE_BYTES || !(ACCEPTED_TYPES as readonly string[]).includes(r.contentType),
    )
  ) {
    await discard();
    return Response.json({ error: "This file type or size is not allowed." }, { status: 400 });
  }
  const verified = files.map((f, i) => ({
    ...f,
    pathname: real[i].pathname,
    mimeType: real[i].contentType,
    sizeBytes: real[i].size,
  }));
  const totalBytes = real.reduce((n, r) => n + r.size, 0);

  const quota = await hit(db, `bytes:${ip}`, LIMITS.bytesPerIpPerDay, DAY, totalBytes);
  if (!quota.ok) {
    await discard();
    return tooMany(quota.retryAfter, "Daily upload limit reached for your connection. Try again tomorrow.");
  }

  const token = await nextToken(db);
  const now = new Date();
  await db.collection("printRequests").insertOne({
    token,
    customer,
    file: verified[0],
    backFile: verified[1] ?? null,
    options,
    status: "pending",
    rejectReason: null,
    createdAt: now,
    acceptedAt: null,
    printedAt: null,
    expiresAt: new Date(now.getTime() + RETENTION_DAYS * 86_400_000),
    submittedFromIp: ip,
  });

  return Response.json({ token }, { status: 201 });
}
