import { issueSignedToken } from "@vercel/blob";
import {
  handleUpload,
  handleUploadPresigned,
  type HandleUploadBody,
  type HandleUploadPresignedBody,
} from "@vercel/blob/client";
import { clientIp } from "@/lib/ip";
import { HOUR, LIMITS } from "@/lib/limits";
import { getDb } from "@/lib/mongodb";
import { ACCEPTED_TYPES, MAX_FILE_BYTES } from "@/lib/options";
import { hit, tooMany } from "@/lib/rateLimit";
import { DEFAULT_PAUSE_MESSAGE, getIntake } from "@/lib/settings";

// Issues a short-lived client token so the browser can upload straight to
// Vercel Blob (serverless request bodies are limited to ~4.5 MB).
export async function POST(request: Request) {
  const length = Number(request.headers.get("content-length") ?? 0);
  if (length > LIMITS.maxJsonBodyBytes) {
    return Response.json({ error: "Request too large" }, { status: 413 });
  }

  const db = await getDb();

  const intake = await getIntake(db);
  if (intake.paused) {
    return Response.json({ error: intake.message ?? DEFAULT_PAUSE_MESSAGE, paused: true }, { status: 503 });
  }

  const limited = await hit(db, `upload:${clientIp(request)}`, LIMITS.uploadTokensPerIpPerHour, HOUR);
  if (!limited.ok) {
    return tooMany(limited.retryAfter, "Too many uploads from your connection. Please try again later.");
  }

  const body = (await request.json().catch(() => null)) as
    | (HandleUploadBody & HandleUploadPresignedBody)
    | null;
  if (!body) return Response.json({ error: "Invalid request" }, { status: 400 });

  const constraints = {
    allowedContentTypes: [...ACCEPTED_TYPES],
    maximumSizeInBytes: MAX_FILE_BYTES,
    validUntil: Date.now() + 10 * 60 * 1000,
  };

  try {
    // Classic store (BLOB_READ_WRITE_TOKEN) or the newer token-less store
    // (BLOB_STORE_ID + OIDC, uploads via presigned URLs).
    const json = process.env.BLOB_READ_WRITE_TOKEN
      ? await handleUpload({
          body,
          request,
          onBeforeGenerateToken: async () => ({ ...constraints, addRandomSuffix: true }),
        })
      : await handleUploadPresigned({
          body,
          request,
          getSignedToken: async (pathname) => ({
            token: await issueSignedToken({ pathname, operations: ["put"], ...constraints }),
            urlOptions: { ...constraints, addRandomSuffix: true },
          }),
        });
    return Response.json(json);
  } catch (err) {
    return Response.json(
      { error: err instanceof Error ? err.message : "Upload failed" },
      { status: 400 },
    );
  }
}
