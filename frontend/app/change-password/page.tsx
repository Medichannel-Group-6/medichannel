import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/AuthCard";
import { ChangePasswordForm } from "@/components/auth/ChangePasswordForm";
import { getSessionUser } from "@/lib/auth-server";
import { redirect } from "next/navigation";

export const metadata: Metadata = { title: "Change password | MediChannel" };
export const dynamic = "force-dynamic";

export default async function ChangePasswordPage() {
  const user = await getSessionUser();
  if (!user) redirect("/login?next=/change-password");

  return (
    <div className="flex min-h-screen flex-col bg-slate-50">
      <header className="border-b border-slate-200 bg-white">
        <div className="mx-auto flex max-w-6xl items-center px-4 py-4 sm:px-6">
          <Link href="/" className="text-lg font-bold text-blue-800">
            MediChannel
          </Link>
        </div>
      </header>
      <main className="flex flex-1 items-start justify-center">
        <AuthCard
          title="Change password"
          description="Use at least 8 characters with a letter, a number and a symbol."
        >
          <ChangePasswordForm required={user.mustChangePassword} />
        </AuthCard>
      </main>
    </div>
  );
}
