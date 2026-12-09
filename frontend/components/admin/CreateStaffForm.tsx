"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import Link from "next/link";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { z } from "zod";

import { errorMessage, ROLE_LABELS } from "@/components/admin/labels";
import { TemporaryPasswordNotice } from "@/components/admin/TemporaryPasswordNotice";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { ApiError, api } from "@/lib/api";
import type { CreateStaffResponse } from "@/lib/types/admin";

const staffSchema = z.object({
  email: z
    .string()
    .trim()
    .min(1, "Enter an email address.")
    .max(120, "Email must be 120 characters or fewer.")
    .pipe(z.email("Enter a valid email address.")),
  displayName: z
    .string()
    .trim()
    .min(2, "Enter a display name of 2 to 120 characters.")
    .max(120, "Enter a display name of 2 to 120 characters."),
  role: z.enum(["DOCTOR", "MANAGER"], { error: "Choose a role." }),
});

type StaffValues = z.infer<typeof staffSchema>;

/**
 * Creates a doctor or manager account. The server generates a temporary password, which is
 * shown once here. Doctor profiles (SLMC number, fee…) are added afterwards by a manager.
 */
export function CreateStaffForm() {
  const [created, setCreated] = useState<CreateStaffResponse | null>(null);
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<StaffValues>({
    resolver: zodResolver(staffSchema),
    defaultValues: { email: "", displayName: "" },
  });

  async function onSubmit(values: StaffValues) {
    setFormError(null);
    try {
      const result = await api.post<CreateStaffResponse>("/admin/users", {
        email: values.email.trim(),
        displayName: values.displayName.trim(),
        role: values.role,
      });
      setCreated(result);
      reset({ email: "", displayName: "" });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === "EMAIL_TAKEN") {
          setError("email", { type: "server", message: error.message });
          return;
        }
        let mapped = false;
        for (const item of error.fieldErrors) {
          if (item.field === "email" || item.field === "displayName" || item.field === "role") {
            setError(item.field, { type: "server", message: item.message });
            mapped = true;
          }
        }
        if (mapped) return;
      }
      setFormError(errorMessage(error, "The account could not be created."));
    }
  }

  if (created) {
    const { user, temporaryPassword } = created;
    return (
      <div className="space-y-4">
        <Alert variant="success">
          {ROLE_LABELS[user.role]} account created for {user.displayName ?? user.email}.
        </Alert>
        <TemporaryPasswordNotice accountLabel={user.email} password={temporaryPassword} />
        {user.role === "DOCTOR" && (
          <p className="text-sm text-slate-600">
            A manager can now link this account to a doctor profile from Manager → Doctors.
          </p>
        )}
        <div className="flex flex-wrap gap-3">
          <Button onClick={() => setCreated(null)}>Create another account</Button>
          <Link
            href="/admin/users"
            className="inline-flex min-h-10 items-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Back to accounts
          </Link>
        </div>
      </div>
    );
  }

  return (
    <Card className="max-w-xl">
      <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
        {formError && <Alert variant="error">{formError}</Alert>}
        <FormField label="Email" required error={errors.email?.message}>
          <Input type="email" autoComplete="off" autoFocus error={Boolean(errors.email)} {...register("email")} />
        </FormField>
        <FormField
          label="Display name"
          required
          hint="Shown in the staff list, e.g. Dr. A. Perera"
          error={errors.displayName?.message}
        >
          <Input autoComplete="off" error={Boolean(errors.displayName)} {...register("displayName")} />
        </FormField>
        <FormField label="Role" required error={errors.role?.message}>
          <Select defaultValue="" error={Boolean(errors.role)} {...register("role")}>
            <option value="" disabled>
              Select…
            </option>
            <option value="DOCTOR">Doctor</option>
            <option value="MANAGER">Manager</option>
          </Select>
        </FormField>
        <p className="text-xs text-slate-500">
          Patients create their own accounts. New admin accounts cannot be created here.
        </p>
        <div className="flex flex-col-reverse gap-3 pt-2 sm:flex-row sm:justify-end">
          <Link
            href="/admin/users"
            className="inline-flex min-h-10 items-center justify-center rounded-md border border-slate-300 bg-white px-4 text-sm font-medium text-slate-800 hover:bg-slate-50"
          >
            Cancel
          </Link>
          <Button type="submit" loading={isSubmitting}>
            Create account
          </Button>
        </div>
      </form>
    </Card>
  );
}
