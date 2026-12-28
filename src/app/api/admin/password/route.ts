import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { z } from "zod";
import { getAdminDoc, requireAdmin } from "@/lib/adminAuth";
import { clientIp } from "@/lib/ip";
import { getDb } from "@/lib/mongodb";
import { hit, tooMany } from "@/lib/rateLimit";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";

const body = z.object({
  current: z.string().min(1).max(200),
  next: z
    .string()
    .min(10, "Use at least 10 characters")
    .refine((s) => new TextEncoder().encode(s).length <= 72, "Password is too long"),
});

// Reset is only possible from inside a signed-in admin session.
export async function POST(request: Request) {
  const denied = await requireAdmin(request);
  if (denied) return denied;

  const db = await getDb();
  const limited = await hit(db, `pwchange:${clientIp(request)}`, 5, 900);
  if (!limited.ok) return tooMany(limited.retryAfter);

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return Response.json({ error: parsed.error.issues[0]?.message ?? "Invalid input" }, { status: 400 });
  }
  const { current, next } = parsed.data;

  const admin = await getAdminDoc();
  if (!admin?.passwordHash || !(await bcrypt.compare(current, admin.passwordHash))) {
    return Response.json({ error: "Current password is incorrect" }, { status: 401 });
  }
  if (current === next) {
    return Response.json({ error: "New password must be different" }, { status: 400 });
  }

  // Bumping pwdVersion signs out every other session; keep this one alive.
  const pwdVersion = (admin.pwdVersion ?? 1) + 1;
  await db.collection("adminAuth").updateOne(
    { _id: "admin" } as never,
    { $set: { passwordHash: await bcrypt.hash(next, 12), pwdVersion, updatedAt: new Date() } },
  );
  (await cookies()).set(SESSION_COOKIE, await signSession(pwdVersion), sessionCookieOptions);
  return Response.json({ ok: true });
}
