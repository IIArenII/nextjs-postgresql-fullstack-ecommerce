import { createClient } from "@/lib/supabase/server";
import { sql } from "@/lib/db";
import { createSession } from "@/lib/auth";
import { resolveRole, type Role } from "@/lib/admin";
import type { User } from "@supabase/supabase-js";
import { NextRequest, NextResponse } from "next/server";

/**
 * True when Google or GitHub itself vouches for the address. user.email alone
 * is not enough: with email confirmation off in Supabase, a signed-in user can
 * change it to any address, including the admin's.
 */
function isEmailFromProvider(user: User): boolean {
  return !!user.email && !!user.identities?.some(
    ({ provider, identity_data: data }) =>
      provider !== "email" &&
      data?.email_verified !== false &&
      data?.email?.toLowerCase() === user.email!.toLowerCase(),
  );
}

export async function GET(request: NextRequest) {
  const { searchParams, origin } = new URL(request.url);
  const code = searchParams.get("code");

  if (!code) {
    return NextResponse.redirect(`${origin}/auth?error=no_code`);
  }

  const supabase = await createClient();

  // Exchange the code for a session
  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data.user) {
    console.error("OAuth callback error:", error);
    return NextResponse.redirect(`${origin}/auth?error=oauth_failed`);
  }

  const { user } = data;
  if (!isEmailFromProvider(user)) {
    console.error("OAuth callback error: email not confirmed by the provider");
    return NextResponse.redirect(`${origin}/auth?error=oauth_failed`);
  }
  const email = user.email!;
  const name =
    user.user_metadata?.full_name ||
    user.user_metadata?.name ||
    user.user_metadata?.user_name ||
    email.split("@")[0];

  // Upsert user in our custom public.users table
  // If they already exist (e.g., registered normally), just fetch them
  // If they're new, create them as a Buyer, auto-verified
  const [existingUser] = await sql`
    SELECT id, role FROM users WHERE email = ${email}
  `;

  let userId: string;
  let role: Role;

  if (existingUser) {
    userId = existingUser.id;
    // The provider proved ownership. Drop what an unproven sign-up had set.
    const [claimed] = await sql`
      UPDATE users SET
        email_verified = TRUE, password_hash = 'oauth-no-password', name = ${name}, role = 'Buyer'
      WHERE id = ${userId} AND email_verified = FALSE
      RETURNING role
    `;
    role = resolveRole(email, claimed?.role ?? existingUser.role);
  } else {
    const [newUser] = await sql`
      INSERT INTO users (email, name, password_hash, role, email_verified)
      VALUES (${email}, ${name}, 'oauth-no-password', 'Buyer', TRUE)
      RETURNING id, role
    `;
    userId = newUser.id;
    role = "Buyer";
  }

  // Issue our standard JWT cookie so the rest of the app works unchanged
  await createSession({ userId, role });

  return NextResponse.redirect(`${origin}/`);
}
