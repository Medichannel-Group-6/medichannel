import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/AuthCard";
import { LoginForm } from "@/components/auth/LoginForm";

export const metadata: Metadata = { title: "Sign in | MediChannel" };

type LoginPageProps = {
  searchParams: Promise<{ next?: string | string[]; registered?: string; changed?: string }>;
};

export default async function LoginPage({ searchParams }: LoginPageProps) {
  const params = await searchParams;
  const next = typeof params.next === "string" ? params.next : null;
  const notice =
    params.changed === "1"
      ? "Your password has been changed. Sign in with your new password."
      : params.registered === "1"
        ? "Your account is ready. Sign in to continue."
        : null;

  return (
    <AuthCard
      title="Sign in"
      description="Patients, doctors and hospital staff sign in here."
      footer={
        <>
          New patient?{" "}
          <Link href="/register" className="font-medium text-blue-800 underline-offset-2 hover:underline">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm next={next} notice={notice} />
    </AuthCard>
  );
}
