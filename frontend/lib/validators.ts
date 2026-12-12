import type { FieldValues, Path, UseFormSetError } from "react-hook-form";
import { z } from "zod";

import type { FieldErrorItem } from "@/lib/types/auth";

export const PASSWORD_RULES = {
  minLength: 8,
  maxUtf8Bytes: 72,
  requiresLetter: true,
  requiresDigit: true,
  requiresSymbol: true,
} as const;

export const emailSchema = z.string().trim().email("Enter a valid email address").max(254);
export const fullNameSchema = z
  .string()
  .trim()
  .min(3, "Name must be at least 3 characters")
  .max(120, "Name must be 120 characters or fewer");
export const nameSchema = fullNameSchema;

export const nicSchema = z
  .string()
  .trim()
  .regex(/^(?:\d{9}[vVxX]|\d{12})$/, "Enter a valid NIC number");
export const phoneSchema = z
  .string()
  .trim()
  .regex(/^07\d{8}$/, "Enter a valid Sri Lankan mobile number");
export const dateOfBirthSchema = z.string().refine((value) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== value) return false;

  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const earliest = new Date(today);
  earliest.setFullYear(earliest.getFullYear() - 120);
  return date < today && date >= earliest;
}, "Enter a date of birth within the past 120 years");
export const addressSchema = z
  .string()
  .trim()
  .min(5, "Address must be at least 5 characters")
  .max(255, "Address must be 255 characters or fewer");
export const genderSchema = z.enum(["MALE", "FEMALE", "OTHER"]);

export const passwordSchema = z
  .string()
  .min(PASSWORD_RULES.minLength, `Password must be at least ${PASSWORD_RULES.minLength} characters`)
  .refine((value) => /[A-Za-z]/.test(value), "Password must include a letter")
  .refine((value) => /\d/.test(value), "Password must include a digit")
  .refine((value) => /[^A-Za-z0-9]/.test(value), "Password must include a symbol")
  .refine(
    (value) => new TextEncoder().encode(value).length <= PASSWORD_RULES.maxUtf8Bytes,
    `Password must be ${PASSWORD_RULES.maxUtf8Bytes} UTF-8 bytes or fewer`,
  );

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Password is required"),
});

export const registerSchema = z
  .object({
    fullName: fullNameSchema,
    email: emailSchema,
    nic: nicSchema,
    dateOfBirth: dateOfBirthSchema,
    gender: genderSchema,
    phone: phoneSchema,
    address: addressSchema,
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your password"),
  })
  .refine((value) => value.password === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  });

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Current password is required"),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Confirm your new password"),
  })
  .refine((value) => value.newPassword === value.confirmPassword, {
    path: ["confirmPassword"],
    message: "Passwords do not match",
  })
  .refine((value) => value.newPassword !== value.currentPassword, {
    path: ["newPassword"],
    message: "New password must be different from the current password",
  });

export const profileSchema = z.object({
  fullName: fullNameSchema,
  gender: genderSchema,
  phone: phoneSchema,
  address: addressSchema,
});
export const patientProfileSchema = profileSchema;

export const bookingSchema = z.object({
  sessionId: z.coerce.number().int().positive("Choose a session"),
  reason: z
    .string()
    .trim()
    .min(3, "Reason must be at least 3 characters")
    .max(500, "Reason must be 500 characters or fewer"),
});

export const feedbackSchema = z.object({
  appointmentId: z.coerce.number().int().positive("Choose an appointment"),
  rating: z.coerce.number().int().min(1, "Select a rating").max(5, "Rating must be between 1 and 5"),
  comment: z.string().trim().max(1000, "Comment must be 1000 characters or fewer").optional(),
});

export const walkInPatientSchema = z.object({
  fullName: fullNameSchema,
  nic: nicSchema,
  dateOfBirth: dateOfBirthSchema,
  gender: genderSchema,
  phone: phoneSchema,
  address: addressSchema,
});

export const walkInSchema = z.object({
  newPatient: walkInPatientSchema,
  sessionId: z.coerce.number().int().positive("Choose a session"),
  reason: z.string().trim().max(500, "Reason must be 500 characters or fewer").optional(),
});

export const paymentSchema = z.object({
  method: z.enum(["CASH", "CARD"]),
  amount: z.coerce.number().finite().min(0, "Amount cannot be negative"),
});

export type LoginFormData = z.infer<typeof loginSchema>;
export type RegisterFormData = z.infer<typeof registerSchema>;
export type ChangePasswordFormData = z.infer<typeof changePasswordSchema>;
export type ProfileFormData = z.infer<typeof profileSchema>;
export type PatientProfileInput = ProfileFormData;
export type BookingFormData = z.infer<typeof bookingSchema>;
export type BookingInput = BookingFormData;
export type FeedbackFormData = z.infer<typeof feedbackSchema>;
export type FeedbackInput = FeedbackFormData;
export type WalkInPatientFormData = z.infer<typeof walkInPatientSchema>;
export type WalkInFormData = z.infer<typeof walkInSchema>;
export type WalkInInput = WalkInFormData;
export type PaymentFormData = z.infer<typeof paymentSchema>;

type BackendFieldErrors = readonly FieldErrorItem[] | { fieldErrors?: readonly FieldErrorItem[] } | null | undefined;

export function getServerFieldErrors(value: unknown): FieldErrorItem[] {
  if (Array.isArray(value)) {
    return value.filter(isFieldError);
  }
  if (typeof value === "object" && value !== null && "fieldErrors" in value) {
    const fieldErrors = (value as { fieldErrors?: unknown }).fieldErrors;
    return Array.isArray(fieldErrors) ? fieldErrors.filter(isFieldError) : [];
  }
  return [];
}

function isFieldError(value: unknown): value is FieldErrorItem {
  return (
    typeof value === "object" &&
    value !== null &&
    "field" in value &&
    typeof value.field === "string" &&
    "message" in value &&
    typeof value.message === "string"
  );
}

/** Applies backend field errors to React Hook Form's setError function. */
export function applyServerFieldErrors<TFieldValues extends FieldValues>(
  setError: UseFormSetError<TFieldValues>,
  fieldErrors: BackendFieldErrors | unknown,
): boolean {
  const errors = getServerFieldErrors(fieldErrors);
  for (const item of errors) {
    setError(item.field as Path<TFieldValues>, { type: "server", message: item.message });
  }
  return errors.length > 0;
}
