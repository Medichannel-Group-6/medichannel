"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { loginSchema, safeNextPath, type LoginValues } from "@/components/auth/schemas";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { ApiError, toApiError } from "@/lib/api";
import { ROLE_HOME, type AuthUser, type LoginResponse } from "@/lib/types/auth";

/** Signs in through the Next.js login route, which stores the token in an httpOnly cookie. */
export async function signIn(email: string, password: string): Promise<AuthUser> {
  let response: Response;
  try {
    response = await fetch("/api/auth/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email, password }),
      credentials: "same-origin",
      cache: "no-store",
    });
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "We could not reach the server. Check your connection and try again.");
  }
  if (!response.ok) throw await toApiError(response);
  return ((await response.json()) as LoginResponse).user;
}

/** Where a user goes after signing in. */
export function landingPath(user: AuthUser, next: string | null): string {
  if (user.mustChangePassword) return "/change-password";
  const home = ROLE_HOME[user.role];
  const safe = safeNextPath(next);
  // Only follow ?next= into the user's own area or a public page.
  const otherArea = Object.values(ROLE_HOME).some(
    (area) => area !== home && safe !== null && (safe === area || safe.startsWith(`${area}/`)),
  );
  return safe && !otherArea ? safe : home;
}

type LoginFormProps = {
  next: string | null;
  /** Success message from the previous step, e.g. after sign-up or a password change. */
  notice?: string | null;
};

export function LoginForm({ next, notice = null }: LoginFormProps) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<LoginValues>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  async function onSubmit(values: LoginValues) {
    setFormError(null);
    try {
      const user = await signIn(values.email.trim(), values.password);
      router.replace(landingPath(user, next));
      router.refresh();
    } catch (error) {
      if (error instanceof ApiError && error.fieldErrors.length > 0) {
        for (const item of error.fieldErrors) {
          if (item.field === "email" || item.field === "password") {
            setError(item.field, { type: "server", message: item.message });
          }
        }
        return;
      }
      setFormError(error instanceof Error ? error.message : "Sign-in failed. Please try again.");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {notice && !formError && <Alert variant="success">{notice}</Alert>}
      {formError && <Alert variant="error">{formError}</Alert>}
      <FormField label="Email" required error={errors.email?.message}>
        <Input
          type="email"
          autoComplete="email"
          autoFocus
          error={Boolean(errors.email)}
          {...register("email")}
        />
      </FormField>
      <FormField label="Password" required error={errors.password?.message}>
        <Input
          type="password"
          autoComplete="current-password"
          error={Boolean(errors.password)}
          {...register("password")}
        />
      </FormField>
      <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
        Sign in
      </Button>
    </form>
  );
}
