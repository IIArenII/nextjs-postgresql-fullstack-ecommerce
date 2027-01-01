"use client";

import { useState } from "react";
import type { Role } from "@/lib/admin";
import { updateAccount, changeRole } from "@/app/account/actions";
import { User, Lock, Mail, ShieldCheck, ArrowLeftRight } from "lucide-react";
import { useRouter } from "next/navigation";
import { toast } from "sonner";

export function AccountForm({
  user,
  canBecomeAdmin,
}: {
  user: { name: string; email: string; role: Role };
  canBecomeAdmin: boolean;
}) {
  const [isPending, setIsPending] = useState(false);
  const [roleChangePending, setRoleChangePending] = useState(false);
  const router = useRouter();

  async function handleSubmit(formData: FormData) {
    setIsPending(true);
    try {
      const result = await updateAccount(formData);
      if (result.success) {
        toast.success('Account settings updated successfully!');
        // Clear password fields
        const form = document.getElementById('account-form') as HTMLFormElement;
        if (form) {
           form.querySelector<HTMLInputElement>('input[name="currentPassword"]')!.value = '';
           form.querySelector<HTMLInputElement>('input[name="newPassword"]')!.value = '';
        }
      } else {
        toast.error(result.error);
      }
    } catch (e: any) {
      toast.error(e.message);
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className="space-y-6">

      <form id="account-form" action={handleSubmit} className="space-y-8">
        {/* Profile Section */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-6 flex items-center gap-2">
            <User className="w-5 h-5 text-blue-600" /> Personal Info
          </h3>
          
          <div className="space-y-4">
            <div>
              <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 mb-1.5 block">
                Full Name
              </label>
              <div className="relative">
                <input
                  name="name"
                  defaultValue={user.name}
                  required
                  className="w-full border p-3 pl-10 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 transition-all"
                  placeholder="Your Name"
                />
                <User className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            <div>
              <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 mb-1.5 block">
                Email Address
              </label>
              <div className="relative">
                <input
                  value={user.email}
                  readOnly
                  disabled
                  className="w-full border p-3 pl-10 rounded-xl bg-slate-50 text-slate-500 dark:border-slate-800 dark:bg-slate-900/50 dark:text-slate-500 cursor-not-allowed"
                />
                <Mail className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
              <p className="mt-1.5 text-xs text-slate-400">Email cannot be changed for security.</p>
            </div>

            <div>
              <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 mb-1.5 block">
                Account Role
              </label>
              <div className="relative">
                <div className="w-full border p-3 pl-10 rounded-xl bg-slate-50 dark:border-slate-800 dark:bg-slate-900/50 flex items-center cursor-not-allowed">
                  <span className={`inline-flex items-center gap-1.5 rounded-full px-3 py-1 text-sm font-bold ${
                    user.role === 'Seller'
                      ? 'bg-purple-100 text-purple-700 dark:bg-purple-950/40 dark:text-purple-300'
                      : 'bg-blue-100 text-blue-700 dark:bg-blue-950/40 dark:text-blue-300'
                  }`}>
                    <ShieldCheck className="w-3.5 h-3.5" />
                    {user.role}
                  </span>
                </div>
                <ShieldCheck className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
              <p className="mt-1.5 text-xs font-semibold text-blue-600 dark:text-blue-400">
                ↓ You can switch your role in the section below
              </p>
            </div>
          </div>
        </div>

        {/* Role Switcher Section */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-2 flex items-center gap-2">
            <ArrowLeftRight className="w-5 h-5 text-blue-600" /> Switch Role
          </h3>
          <p className="text-sm text-slate-500 dark:text-slate-400 mb-4">
            You are currently a{" "}
            <span className={`font-bold ${
              user.role === 'Seller' ? 'text-purple-600 dark:text-purple-400' : 
              user.role === 'Admin' ? 'text-blue-600 font-black tracking-tighter' :
              'text-blue-600 dark:text-blue-400'
            }`}>
              {user.role}
            </span>.
            {user.role === 'Admin' 
              ? " You have full platform control. Switching will temporarily hide Admin tools."
              : user.role === 'Buyer'
                ? " Switch to Seller to list products and manage orders."
                : " Switch to Buyer to purchase products."}
          </p>

          <div className="p-3 rounded-xl bg-amber-50 border border-amber-100 dark:bg-amber-950/30 dark:border-amber-900/50 text-xs text-amber-700 dark:text-amber-400 mb-5">
            ⚠️ Switching roles changes what you can do immediately. Your previous data (orders, listings) stays in the database.
          </div>

          <div className="flex flex-col gap-3">
            <button
              type="button"
              disabled={roleChangePending}
              onClick={async () => {
                let newRole: "Buyer" | "Seller" | "Admin";
                if (user.role === 'Admin') {
                  newRole = 'Buyer';
                } else {
                  newRole = user.role === 'Buyer' ? 'Seller' : 'Buyer';
                }
                
                setRoleChangePending(true);
                try {
                  const result = await changeRole(newRole);
                  if (!result.success) {
                    toast.error(result.error);
                    return;
                  }
                  toast.success(`Role changed! Refreshing...`, { duration: 2000 });
                  setTimeout(() => window.location.reload(), 800);
                } catch (e: any) {
                  toast.error(e.message);
                } finally {
                  setRoleChangePending(false);
                }
              }}
              className={`w-full rounded-xl px-6 py-3 text-sm font-bold text-white transition disabled:opacity-50 hover:-translate-y-0.5 active:translate-y-0 ${
                user.role === 'Admin' ? 'bg-slate-800' :
                user.role === 'Buyer' ? 'bg-purple-600 hover:bg-purple-700' : 'bg-blue-600 hover:bg-blue-700'
              }`}
            >
              {roleChangePending ? 'Switching...' : 
                user.role === 'Admin' ? 'Switch to Buyer Mode' :
                `Switch to ${user.role === 'Buyer' ? 'Seller' : 'Buyer'}`}
            </button>

            {/* Special Restore Admin Button for authorized account */}
            {canBecomeAdmin && user.role !== 'Admin' && (
              <button
                type="button"
                disabled={roleChangePending}
                onClick={async () => {
                  setRoleChangePending(true);
                  try {
                    const result = await changeRole('Admin');
                    if (!result.success) {
                      toast.error(result.error);
                      return;
                    }
                    toast.success("Admin powers restored! Refreshing...", { duration: 2000 });
                    setTimeout(() => window.location.reload(), 800);
                  } catch (e: any) {
                    toast.error(e.message);
                  } finally {
                    setRoleChangePending(false);
                  }
                }}
                className="w-full rounded-xl px-6 py-3 text-sm font-bold text-blue-700 bg-blue-50 border border-blue-200 hover:bg-blue-100 transition dark:bg-blue-900/20 dark:text-blue-400 dark:border-blue-800/50"
              >
                {roleChangePending ? 'Restoring...' : '🔐 Restore Admin Credentials'}
              </button>
            )}
          </div>
        </div>

        {/* Password Section */}
        <div className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm dark:border-slate-800 dark:bg-slate-950">
          <h3 className="text-lg font-bold text-slate-900 dark:text-white mb-6 flex items-center gap-2">
            <Lock className="w-5 h-5 text-blue-600" /> Security
          </h3>
          
          <div className="space-y-4">
            <p className="text-xs text-slate-500 dark:text-slate-400 bg-slate-50 dark:bg-slate-900 p-3 rounded-lg border border-slate-100 dark:border-slate-800">
              Leave password fields empty if you don&apos;t want to change your password.
            </p>

            <div>
              <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 mb-1.5 block">
                Current Password
              </label>
              <div className="relative">
                <input
                  name="currentPassword"
                  type="password"
                  className="w-full border p-3 pl-10 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 transition-all"
                  placeholder="••••••••"
                />
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
            </div>

            <div>
              <label className="text-sm font-semibold text-slate-600 dark:text-slate-400 mb-1.5 block">
                New Password
              </label>
              <div className="relative">
                <input
                  name="newPassword"
                  type="password"
                  minLength={8}
                  className="w-full border p-3 pl-10 rounded-xl outline-none focus:ring-2 focus:ring-blue-500 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 transition-all"
                  placeholder="At least 8 characters"
                />
                <Lock className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              </div>
              <p className="mt-1.5 text-xs text-slate-500 dark:text-slate-400">
                At least 8 characters. Use letters, numbers, and symbols (ASCII only). 
                No accented chars or spaces at edges.
              </p>
            </div>
          </div>
        </div>

        <button
          type="submit"
          disabled={isPending}
          className="w-full rounded-2xl bg-slate-900 px-6 py-4 text-base font-bold text-white shadow-lg transition hover:bg-slate-800 hover:-translate-y-0.5 active:translate-y-0 disabled:opacity-50 dark:bg-white dark:text-slate-900 dark:hover:bg-slate-200 shadow-blue-500/10"
        >
          {isPending ? "Saving changes..." : "Save Account Settings"}
        </button>
      </form>
    </div>
  );
}
