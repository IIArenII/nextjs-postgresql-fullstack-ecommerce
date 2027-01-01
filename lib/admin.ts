import { isDemoEmail } from "@/lib/demo-accounts.mjs";

export type Role = "Buyer" | "Seller" | "Admin";

/**
 * True only for the account named in the server-only ADMIN_EMAIL variable.
 * Fails closed: nobody is an admin when it is unset, and a demo account is
 * refused even if ADMIN_EMAIL names it by mistake.
 *
 * The match is case-sensitive on purpose. users.email is unique per exact
 * spelling, so ignoring case would let a second account such as
 * "Owner@..." pass as "owner@...".
 */
export function isAdminEmail(email: string | null | undefined): boolean {
  const adminEmail = process.env.ADMIN_EMAIL?.trim();
  if (!adminEmail || !email) return false;
  return email === adminEmail && !isDemoEmail(email);
}

/** The role an account may act with: a stored 'Admin' role alone is not enough. */
export function resolveRole(email: string, storedRole: Role): Role {
  return storedRole === "Admin" && !isAdminEmail(email) ? "Buyer" : storedRole;
}
