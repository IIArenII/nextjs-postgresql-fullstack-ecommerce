import { Metadata } from "next";
import { getSession } from "@/lib/auth";
import { isAdminEmail, resolveRole } from "@/lib/admin";
import { sql } from "@/lib/db";
import { redirect } from "next/navigation";
import { AppShell } from "@/components/AppShell";
import { AccountForm } from "@/components/AccountForm";

export const metadata: Metadata = {
  title: "Account Settings",
  description: "Manage your personal information and preferences.",
  robots: {
    index: false,
    follow: true,
  },
};

export default async function AccountPage() {
  const session = await getSession();
  if (!session) redirect("/auth");

  const [user] = await sql`
    SELECT name, email, role 
    FROM users 
    WHERE id = ${session.userId}
  `;

  if (!user) redirect("/auth");

  return (
    <AppShell 
      title="Account Settings" 
      subtitle="Manage your personal information and security settings."
    >
      <div className="max-w-xl">
        <AccountForm
          user={{ name: user.name, email: user.email, role: resolveRole(user.email, user.role) }}
          canBecomeAdmin={isAdminEmail(user.email)}
        />
      </div>
    </AppShell>
  );
}
