import type { Metadata } from "next";
import Link from "next/link";

import { AuthCard } from "@/components/auth/AuthCard";
import { RegisterForm } from "@/components/auth/RegisterForm";

export const metadata: Metadata = { title: "Create an account | MediChannel" };

export default function RegisterPage() {
  return (
    <AuthCard
      wide
      title="Create a patient account"
      description="Book physical or online appointments and follow your queue number live."
      footer={
        <>
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-blue-800 underline-offset-2 hover:underline">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm />
    </AuthCard>
  );
}
