import bcrypt from "bcryptjs";
import { cookies } from "next/headers";
import { z } from "zod";
import { getAdminDoc } from "@/lib/adminAuth";
import { clientIp } from "@/lib/ip";
import { LIMITS } from "@/lib/limits";
import { getDb } from "@/lib/mongodb";
import { hit, tooMany } from "@/lib/rateLimit";
import { SESSION_COOKIE, sessionCookieOptions, signSession } from "@/lib/session";

const body = z.object({ password: z.string().min(1).max(200) });

// A real-looking hash, so a missing admin takes as long as a wrong password.
const DUMMY_HASH = "$2b$12$C6UzMDM.H6dfI/f/IKcEeO5nZ1X0Xk0W1cJ3sQ0yq3o1Zr5c7oG6e";

export async function POST(request: Request) {
  const db = await getDb();
  const ip = clientIp(request);

  const perIp = await hit(db, `login:ip:${ip}`, LIMITS.loginPerIpPer15Min, 900);
  if (!perIp.ok) return tooMany(perIp.retryAfter, "Too many sign-in attempts. Try again later.");
  const global = await hit(db, "login:global", LIMITS.loginGlobalPer15Min, 900);
  if (!global.ok) return tooMany(global.retryAfter, "Sign-in is temporarily locked. Try again later.");

  const parsed = body.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return Response.json({ error: "Enter your password" }, { status: 400 });

  const admin = await getAdminDoc();
  const ok = await bcrypt.compare(parsed.data.password, admin?.passwordHash ?? DUMMY_HASH);
  if (!admin?.passwordHash) {
    return Response.json(
      { error: "Admin password has not been set up yet. See the README." },
      { status: 503 },
    );
  }
  if (!ok) return Response.json({ error: "Incorrect password" }, { status: 401 });

  (await cookies()).set(SESSION_COOKIE, await signSession(admin.pwdVersion ?? 1), sessionCookieOptions);
  return Response.json({ ok: true });
}
