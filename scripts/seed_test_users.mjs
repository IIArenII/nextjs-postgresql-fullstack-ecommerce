/**
 * scripts/seed_test_users.mjs
 *
 * Creates (or refreshes) the two demo accounts shared with visitors and used
 * by the Playwright E2E tests. Their addresses live in lib/demo-accounts.mjs;
 * their passwords come from the environment (see .env.example).
 *
 * HOW TO USE:
 *   node --env-file=.env.local --env-file=.env.test scripts/seed_test_users.mjs
 */

import postgres from "postgres";
import bcrypt from "bcrypt";
import { DEMO_BUYER_EMAIL, DEMO_SELLER_EMAIL } from "../lib/demo-accounts.mjs";

function requireEnv(name) {
  const value = process.env[name];
  if (!value) {
    console.error(`❌ ${name} is not set.`);
    process.exit(1);
  }
  return value;
}

const TEST_BUYER = {
  name: "Demo Buyer",
  email: DEMO_BUYER_EMAIL,
  password: requireEnv("TEST_BUYER_PASSWORD"),
  role: "Buyer",
};

const TEST_SELLER = {
  name: "Demo Seller",
  email: DEMO_SELLER_EMAIL,
  password: requireEnv("TEST_SELLER_PASSWORD"),
  role: "Seller",
};

const sql = postgres(requireEnv("DATABASE_URL"));

async function upsertUser({ name, email, password, role }) {
  const hash = await bcrypt.hash(password, 10);

  const [existing] = await sql`SELECT id FROM users WHERE email = ${email}`;

  if (existing) {
    await sql`
      UPDATE users
      SET name = ${name}, password_hash = ${hash}, role = ${role}, email_verified = TRUE
      WHERE email = ${email}
    `;
    console.log(`✅ Updated existing user: ${email} (${role})`);
  } else {
    await sql`
      INSERT INTO users (name, email, password_hash, role, email_verified)
      VALUES (${name}, ${email}, ${hash}, ${role}, TRUE)
    `;
    console.log(`✅ Created new user: ${email} (${role})`);
  }
}

async function run() {
  try {
    console.log("🌱 Seeding test users...\n");
    await upsertUser(TEST_BUYER);
    await upsertUser(TEST_SELLER);
    console.log("\n✨ Done! Your test accounts are ready.");
  } catch (err) {
    console.error("❌ Error seeding test users:", err.message);
    process.exitCode = 1;
  } finally {
    await sql.end();
  }
}

run();
