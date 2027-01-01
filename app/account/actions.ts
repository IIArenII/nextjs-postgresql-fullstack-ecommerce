"use server";

import { sql } from "@/lib/db";
import { createSession, getSession } from "@/lib/auth";
import { isAdminEmail } from "@/lib/admin";
import { isDemoEmail } from "@/lib/demo-accounts.mjs";
import bcrypt from "bcrypt";
import { revalidatePath } from "next/cache";
import { validatePassword } from "@/lib/validation";

export async function updateAccount(formData: FormData) {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated");

  const name = (formData.get("name") as string).trim();
  const currentPassword = formData.get("currentPassword") as string;
  const newPassword = formData.get("newPassword") as string;

  if (!name) throw new Error("Name is required");

  // 1. Fetch current user
  const [user] = await sql`SELECT email, password_hash FROM users WHERE id = ${session.userId}`;
  if (!user) throw new Error("User not found");

  // Demo logins are shared: one visitor must not lock out or rename the rest
  if (isDemoEmail(user.email)) {
    return { success: false as const, error: "Demo account details cannot be changed" };
  }

  // 2. If trying to change password, verify current password
  let newHash = user.password_hash;
  if (newPassword) {
    if (!currentPassword) throw new Error("Current password is required to set a new one");
    
    const isMatch = await bcrypt.compare(currentPassword, user.password_hash);
    if (!isMatch) throw new Error("Current password is incorrect");

    const passwordError = validatePassword(newPassword);
    if (passwordError) throw new Error(passwordError);

    newHash = await bcrypt.hash(newPassword, 10);
  }

  // 3. Update database
  await sql`
    UPDATE users
    SET name = ${name}, password_hash = ${newHash}
    WHERE id = ${session.userId}
  `;

  revalidatePath("/account");
  return { success: true as const };
}

export async function changeRole(newRole: "Buyer" | "Seller" | "Admin") {
  const session = await getSession();
  if (!session) throw new Error("Not authenticated");

  // Only the account named in ADMIN_EMAIL may switch to Admin
  const [user] = await sql`SELECT email FROM users WHERE id = ${session.userId}`;
  const isAdminAuthorized = isAdminEmail(user?.email);

  // Demo logins are shared: a switch would change the role for every visitor
  if (user && isDemoEmail(user.email)) {
    return { success: false as const, error: "The role of a demo account cannot be changed" };
  }

  if (newRole === "Admin" && !isAdminAuthorized) {
    throw new Error("Unauthorized to become Admin");
  }

  if (newRole !== "Buyer" && newRole !== "Seller" && newRole !== "Admin") {
    throw new Error("Invalid role");
  }

  // 1. Update the database
  await sql`
    UPDATE users SET role = ${newRole} WHERE id = ${session.userId}
  `;

  // 2. Reissue the JWT cookie with the new role
  // This is critical — without this the app still reads the old role until re-login
  await createSession({ userId: session.userId, role: newRole });

  revalidatePath("/account");
  return { success: true as const };
}
