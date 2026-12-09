"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { useForm } from "react-hook-form";

import { landingPath, signIn } from "@/components/auth/LoginForm";
import { PASSWORD_HINT, registerSchema, type RegisterValues } from "@/components/auth/schemas";
import { Alert } from "@/components/ui/Alert";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { Textarea } from "@/components/ui/Textarea";
import { ApiError, api } from "@/lib/api";
import type { AuthUser } from "@/lib/types/auth";

const FIELDS = [
  "fullName",
  "nic",
  "dateOfBirth",
  "gender",
  "phone",
  "email",
  "address",
  "password",
] as const;

type ServerField = (typeof FIELDS)[number];

function isServerField(field: string): field is ServerField {
  return (FIELDS as readonly string[]).includes(field);
}

function todayInColombo(): string {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Colombo" }).format(new Date());
}

/** Patient sign-up (BR-10). On success the patient is signed in straight away. */
export function RegisterForm() {
  const router = useRouter();
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RegisterValues>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      nic: "",
      dateOfBirth: "",
      phone: "",
      email: "",
      address: "",
      password: "",
      confirmPassword: "",
    },
  });

  async function onSubmit(values: RegisterValues) {
    setFormError(null);
    const email = values.email.trim();
    try {
      await api.post<AuthUser>("/auth/register", {
        fullName: values.fullName.trim(),
        nic: values.nic.trim().toUpperCase(),
        dateOfBirth: values.dateOfBirth,
        gender: values.gender,
        phone: values.phone.trim(),
        email,
        address: values.address.trim(),
        password: values.password,
      });
    } catch (error) {
      if (error instanceof ApiError) {
        if (error.code === "EMAIL_TAKEN") {
          setError("email", { type: "server", message: error.message });
          return;
        }
        if (error.code === "NIC_TAKEN") {
          setError("nic", { type: "server", message: error.message });
          return;
        }
        let mapped = false;
        for (const item of error.fieldErrors) {
          if (isServerField(item.field)) {
            setError(item.field, { type: "server", message: item.message });
            mapped = true;
          }
        }
        if (mapped) return;
      }
      setFormError(error instanceof Error ? error.message : "Sign-up failed. Please try again.");
      return;
    }

    try {
      const user = await signIn(email, values.password);
      router.replace(landingPath(user, null));
      router.refresh();
    } catch {
      // The account exists; let the patient sign in by hand.
      router.replace("/login?registered=1");
    }
  }

  return (
    <form onSubmit={handleSubmit(onSubmit)} noValidate className="space-y-4">
      {formError && <Alert variant="error">{formError}</Alert>}
      <FormField label="Full name" required error={errors.fullName?.message}>
        <Input autoComplete="name" autoFocus error={Boolean(errors.fullName)} {...register("fullName")} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="NIC number" required hint="9 digits and V or X, or 12 digits" error={errors.nic?.message}>
          <Input autoComplete="off" error={Boolean(errors.nic)} {...register("nic")} />
        </FormField>
        <FormField label="Date of birth" required error={errors.dateOfBirth?.message}>
          <Input
            type="date"
            max={todayInColombo()}
            autoComplete="bday"
            error={Boolean(errors.dateOfBirth)}
            {...register("dateOfBirth")}
          />
        </FormField>
        <FormField label="Gender" required error={errors.gender?.message}>
          <Select defaultValue="" error={Boolean(errors.gender)} {...register("gender")}>
            <option value="" disabled>
              Select…
            </option>
            <option value="FEMALE">Female</option>
            <option value="MALE">Male</option>
            <option value="OTHER">Other</option>
          </Select>
        </FormField>
        <FormField label="Mobile number" required hint="For example 0771234567" error={errors.phone?.message}>
          <Input type="tel" inputMode="numeric" autoComplete="tel" error={Boolean(errors.phone)} {...register("phone")} />
        </FormField>
      </div>
      <FormField label="Email" required error={errors.email?.message}>
        <Input type="email" autoComplete="email" error={Boolean(errors.email)} {...register("email")} />
      </FormField>
      <FormField label="Address" required error={errors.address?.message}>
        <Textarea rows={2} autoComplete="street-address" error={Boolean(errors.address)} {...register("address")} />
      </FormField>
      <div className="grid gap-4 sm:grid-cols-2">
        <FormField label="Password" required hint={PASSWORD_HINT} error={errors.password?.message}>
          <Input type="password" autoComplete="new-password" error={Boolean(errors.password)} {...register("password")} />
        </FormField>
        <FormField label="Confirm password" required error={errors.confirmPassword?.message}>
          <Input
            type="password"
            autoComplete="new-password"
            error={Boolean(errors.confirmPassword)}
            {...register("confirmPassword")}
          />
        </FormField>
      </div>
      <p className="text-xs text-slate-500">
        Your NIC, date of birth, phone number and address are stored encrypted and are only used for your
        appointments.
      </p>
      <Button type="submit" className="w-full" size="lg" loading={isSubmitting}>
        Create account
      </Button>
    </form>
  );
}
