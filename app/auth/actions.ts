"use server";

import { sql } from "@/lib/db";
import bcrypt from "bcrypt";
import { cookies } from "next/headers";
import { sendVerificationEmail } from "@/lib/email";
import { createSession } from "@/lib/auth";
import { resolveRole, type Role } from "@/lib/admin";
import { isDemoEmail } from "@/lib/demo-accounts.mjs";
import { clearAttempts, getClientIp, limitAttempts } from "@/lib/rate-limit";
import { createVerificationCode } from "@/lib/verification-code";
import { validateEmail, validatePassword } from "@/lib/validation";

export async function handleAuth(formData: FormData) {
  const type = formData.get("type");
  const email = formData.get("email") as string;
  const password = formData.get("password") as string;
  const name = formData.get("name") as string;

  let userId: string;
  let role: Role = "Buyer";

  if (type === "register") {
    // Validate Gmail and Password
    const emailError = validateEmail(email);
    if (emailError) throw new Error(emailError);

    const passwordError = validatePassword(password);
    if (passwordError) throw new Error(passwordError);

    // Each sign-up sends an email, so limit it per inbox and per visitor
    await limitAttempts(`register:email:${email.toLowerCase()}`, 3, 60);
    await limitAttempts(`register:ip:${await getClientIp()}`, 10, 60);

    // Check if the user already exists to provide a friendly error message
    const [existingUser] = await sql`SELECT id, email_verified FROM users WHERE email = ${email}`;
    
    const token = createVerificationCode();
    const expires = new Date(Date.now() + 15 * 60 * 1000); // 15 minutes from now

    const hash = await bcrypt.hash(password, 10);
    role = formData.get("role") === "seller" ? "Seller" : "Buyer";

    if (existingUser) {
      if (!existingUser.email_verified) {
        // Nobody has proven they own this address yet, so the newest sign-up
        // replaces the earlier details instead of keeping a stranger's.
        await sql`
          UPDATE users SET password_hash = ${hash}, name = ${name}, role = ${role}
          WHERE email = ${email} AND email_verified = FALSE
        `;
        await sql`DELETE FROM verification_tokens WHERE identifier = ${email}`;
        await sql`
          INSERT INTO verification_tokens (identifier, token, expires)
          VALUES (${email}, ${token}, ${expires})
        `;
        await sendVerificationEmail(email, token);
        return { success: true, requiresVerification: true, email };
      }
      throw new Error("Email already in use");
    }

    await sql`
      INSERT INTO users (email, password_hash, name, role)
      VALUES (${email}, ${hash}, ${name}, ${role})
    `;

    await sql`
      INSERT INTO verification_tokens (identifier, token, expires)
      VALUES (${email}, ${token}, ${expires})
    `;

    // Send the email
    await sendVerificationEmail(email, token);

    return { success: true, requiresVerification: true, email };
  } else {
    // Per visitor and, more loosely, per account in case many visitors join in.
    // Demo passwords are public, so a shared limit there would only lock people out.
    const attemptKey = `login:${await getClientIp()}:${email.toLowerCase()}`;
    await limitAttempts(attemptKey, 10, 15);
    if (!isDemoEmail(email)) await limitAttempts(`login:email:${email.toLowerCase()}`, 100, 15);

    const [user] =
      await sql`SELECT id, password_hash, role, email_verified FROM users WHERE email = ${email}`;

    if (!user || !(await bcrypt.compare(password, user.password_hash))) {
      throw new Error("Invalid email or password");
    }
    await clearAttempts(attemptKey);

    if (!user.email_verified) {
      throw new Error("Please check your email to verify your account before logging in.");
    }

    userId = user.id;
    role = resolveRole(email, user.role);
  }

  // Create JWT Session with the UUID
  await createSession({ userId, role });

  return { success: true, role };
}

export async function logout() {
  const cookieStore = await cookies();
  cookieStore.delete("session");
  return { success: true };
}

/**
 * The code proves who owns the address, so the password given with it becomes
 * the account's password. Otherwise one set by whoever signed up first with
 * someone else's address would stay valid.
 */
export async function verifyEmailCode(email: string, code: string, password: string) {
  await limitAttempts(`verify:${await getClientIp()}:${email.toLowerCase()}`, 10, 15);

  const passwordError = validatePassword(password);
  if (passwordError) throw new Error(passwordError);

  // Check if token exists and is not expired
  const [verificationToken] = await sql`
    SELECT identifier, expires 
    FROM verification_tokens 
    WHERE identifier = ${email} AND token = ${code.trim().toUpperCase()}
  `;

  if (!verificationToken) {
    throw new Error("Invalid verification code.");
  }

  if (new Date(verificationToken.expires) < new Date()) {
    throw new Error("Verification code has expired.");
  }

  // Update user to verified
  await sql`
    UPDATE users
    SET email_verified = TRUE, password_hash = ${await bcrypt.hash(password, 10)}
    WHERE email = ${email} AND email_verified = FALSE
  `;

  // Delete token
  await sql`
    DELETE FROM verification_tokens
    WHERE identifier = ${email}
  `;

  return { success: true };
}
