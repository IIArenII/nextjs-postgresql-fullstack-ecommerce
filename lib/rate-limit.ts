import { headers } from "next/headers";
import { sql } from "@/lib/db";

/**
 * Counts one attempt for `key` and throws once more than `max` were made in
 * the window. The count is taken before the protected work, in one atomic
 * statement, so parallel requests cannot slip past it.
 */
export async function limitAttempts(key: string, max: number, windowMinutes: number): Promise<void> {
  const [row] = await sql<{ attempts: number }[]>`
    INSERT INTO rate_limits AS r (key, attempts, resets_at)
    VALUES (${key}, 1, NOW() + ${windowMinutes} * INTERVAL '1 minute')
    ON CONFLICT (key) DO UPDATE SET
      attempts = CASE WHEN r.resets_at < NOW() THEN 1 ELSE r.attempts + 1 END,
      resets_at = CASE WHEN r.resets_at < NOW() THEN EXCLUDED.resets_at ELSE r.resets_at END
    RETURNING attempts
  `;
  if (row.attempts > max) {
    throw new Error("Too many attempts. Please wait a while and try again.");
  }
  // Keeps the table small without a scheduled job
  if (Math.random() < 0.01) await sql`DELETE FROM rate_limits WHERE resets_at < NOW()`;
}

export async function clearAttempts(key: string): Promise<void> {
  await sql`DELETE FROM rate_limits WHERE key = ${key}`;
}

/** The visitor's address as set by the hosting proxy (Vercel overwrites both headers). */
export async function getClientIp(): Promise<string> {
  const h = await headers();
  return h.get("x-real-ip") ?? h.get("x-forwarded-for")?.split(",")[0].trim() ?? "unknown";
}
