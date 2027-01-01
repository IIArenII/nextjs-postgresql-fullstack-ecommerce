import { SignJWT, jwtVerify } from "jose";
import { cookies } from "next/headers";
import { isAdminEmail, type Role } from "@/lib/admin";
import { sql } from "@/lib/db";

export type SessionPayload = { userId: string; role: Role };

// Read on use rather than at import, so `next build` works without the secret.
function getJwtSecret(): Uint8Array {
  const secret = process.env.JWT_SECRET;
  if (!secret) throw new Error("JWT_SECRET is not set");
  return new TextEncoder().encode(secret);
}

export async function createSession({ userId, role }: SessionPayload): Promise<void> {
  const token = await new SignJWT({ userId, role })
    .setProtectedHeader({ alg: "HS256" })
    .setIssuedAt()
    .setExpirationTime("24h")
    .sign(getJwtSecret());

  const cookieStore = await cookies();
  cookieStore.set("session", token, {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24,
  });
}

export async function getSession(): Promise<SessionPayload | null> {
  const cookieStore = await cookies();
  // Outside the try block: a missing secret is an error, not a logged-out user.
  const secret = getJwtSecret();
  const token = cookieStore.get("session")?.value;
  if (!token) return null;
  try {
    const { payload } = await jwtVerify(token, secret);
    const { userId, role } = payload as { userId: string; role: string };
    if (!userId || (role !== "Buyer" && role !== "Seller" && role !== "Admin")) return null;
    return { userId, role };
  } catch {
    return null;
  }
}

/**
 * Admin check for pages and actions. The session cookie lives for 24h, so the
 * role and address are re-read from the database instead of trusting it.
 */
export async function isCurrentUserAdmin(): Promise<boolean> {
  const session = await getSession();
  if (session?.role !== "Admin") return false;
  const [user] = await sql`SELECT email, role FROM users WHERE id = ${session.userId}`;
  return user?.role === "Admin" && isAdminEmail(user.email);
}
