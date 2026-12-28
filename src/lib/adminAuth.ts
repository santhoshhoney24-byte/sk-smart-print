import { cookies } from "next/headers";
import { getDb } from "@/lib/mongodb";
import { SESSION_COOKIE, verifySession } from "@/lib/session";

export type AdminAuthDoc = { _id: string; passwordHash?: string; pwdVersion?: number };

export async function getAdminDoc() {
  const db = await getDb();
  return db.collection<AdminAuthDoc>("adminAuth").findOne({ _id: "admin" });
}

/**
 * Call at the top of every /api/admin/* handler. Returns a Response to send
 * back if the caller is not allowed, or null if they are the signed-in admin.
 * The session is also checked against the database, so changing the password
 * signs out every other session.
 */
export async function requireAdmin(request: Request): Promise<Response | null> {
  const unauthorized = () => Response.json({ error: "Not signed in" }, { status: 401 });

  // CSRF defence in depth (the cookie is already SameSite=Strict).
  if (!["GET", "HEAD", "OPTIONS"].includes(request.method)) {
    const origin = request.headers.get("origin");
    if (origin && new URL(origin).host !== request.headers.get("host")) {
      return Response.json({ error: "Bad origin" }, { status: 403 });
    }
  }

  const session = await verifySession((await cookies()).get(SESSION_COOKIE)?.value);
  if (!session) return unauthorized();

  const admin = await getAdminDoc();
  if (!admin?.passwordHash || (admin.pwdVersion ?? 1) !== session.pv) return unauthorized();
  return null;
}
