/**
 * scripts/reset_password.mjs
 *
 * Sets a new password for one existing account. Reads DATABASE_URL,
 * RESET_EMAIL and RESET_PASSWORD from the environment; prints no password.
 *
 * HOW TO USE:
 *   node --env-file=.env.local scripts/reset_password.mjs
 */

import postgres from "postgres";
import bcrypt from "bcrypt";

const { DATABASE_URL, RESET_EMAIL, RESET_PASSWORD } = process.env;

if (!DATABASE_URL || !RESET_EMAIL || !RESET_PASSWORD) {
  console.error("❌ Set DATABASE_URL, RESET_EMAIL and RESET_PASSWORD.");
  process.exit(1);
}
if (RESET_PASSWORD.length < 12) {
  console.error("❌ RESET_PASSWORD must be at least 12 characters long.");
  process.exit(1);
}

const sql = postgres(DATABASE_URL);

try {
  const hash = await bcrypt.hash(RESET_PASSWORD, 10);
  const result = await sql`
    UPDATE users SET password_hash = ${hash} WHERE email = ${RESET_EMAIL}
  `;
  if (result.count === 0) throw new Error(`no account found for ${RESET_EMAIL}`);
  console.log(`✅ Password changed for ${RESET_EMAIL}.`);
} catch (err) {
  console.error("❌ Could not change the password:", err.message);
  process.exitCode = 1;
} finally {
  await sql.end();
}
