"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { changePasswordSchema, PASSWORD_HINT, type ChangePasswordValues } from "@/components/auth/schemas";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { ApiError, api } from "@/lib/api";

async function signOut() {
  try {
    await fetch("/api/auth/logout", { method: "POST", credentials: "same-origin" });
  } catch {
    // The cookie expires on its own; the next page still asks the user to sign in.
  }
}

/**
 * Changes the password, then signs the user out: the current token still says a change is
 * required, so the user signs in again with the new password to get a fresh one.
 */
export function ChangePasswordForm({ required }: { required: boolean }) {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<ChangePasswordValues>({
    resolver: zodResolver(changePasswordSchema),
    defaultValues: { currentPassword: "", newPassword: "", confirmPassword: "" },
  });

  async function onSubmit(values: ChangePasswordValues) {
    setFormError(null);
    try {
      await api.post("/auth/change-password", {
        currentPassword: values.currentPassword,
        newPassword: values.newPassword,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        let mapped = false;
        for (const item of error.fieldErrors) {
          if (item.field === "currentPassword" || item.field === "newPassword") {
            setError(item.field, { type: "server", message: item.message });
            mapped = true;
          }
        }
        if (mapped) return;
        if (error.status === 400 && /current password/i.test(error.message)) {
          setError("currentPassword", { type: "server", message: error.message });
          return;
        }
      }
      setFormError(error instanceof Error ? error.message : "The password could not be changed. Please try again.");
      return;
    }

    await signOut();
    router.replace("/login?changed=1");
    router.refresh();
  }

  async function cancel() {
    if (required) {
      await signOut();
      router.replace("/login");
      router.refresh();
    } else {
      router.back();
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {required && (
        <Alert variant="warning">
          Your account uses a temporary password. Choose a new one before you continue.
        </Alert>
      )}
      {formError && <Alert variant="error">{formError}</Alert>}
      <FormField label="Current password" required error={errors.currentPassword?.message}>
        <Input
          type="password"
          autoComplete="current-password"
          autoFocus
          error={Boolean(errors.currentPassword)}
          {...register("currentPassword")}
        />
      </FormField>
      <FormField label="New password" required hint={PASSWORD_HINT} error={errors.newPassword?.message}>
        <Input
          type="password"
          autoComplete="new-password"
          error={Boolean(errors.newPassword)}
          {...register("newPassword")}
        />
      </FormField>
      <FormField label="Confirm new password" required error={errors.confirmPassword?.message}>
        <Input
          type="password"
          autoComplete="new-password"
          error={Boolean(errors.confirmPassword)}
          {...register("confirmPassword")}
        />
      </FormField>
      <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={cancel} disabled={isSubmitting}>
          {required ? "Sign out" : "Cancel"}
        </Button>
        <Button type="submit" loading={isSubmitting}>
          Change password
        </Button>
      </div>
    </form>
  );
}
