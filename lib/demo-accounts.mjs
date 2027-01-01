// Shared with scripts/seed_test_users.mjs (plain Node), hence .mjs.
// These logins are handed to visitors, so they must never gain Admin rights.
// example.com is reserved (RFC 2606): nobody can own or receive mail at it.
export const DEMO_BUYER_EMAIL = "alici@example.com";
export const DEMO_SELLER_EMAIL = "satici@example.com";

/** @param {string} email */
export function isDemoEmail(email) {
  return [DEMO_BUYER_EMAIL, DEMO_SELLER_EMAIL].includes(email.trim().toLowerCase());
}
