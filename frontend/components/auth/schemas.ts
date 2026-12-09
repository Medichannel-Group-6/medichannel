import { z } from "zod";

/** BR-10 password rule, same as the backend PasswordPolicy. */
export const PASSWORD_HINT = "At least 8 characters with a letter, a number and a symbol.";

export const passwordSchema = z
  .string()
  .min(8, PASSWORD_HINT)
  .max(72, "Use 72 characters or fewer.")
  .refine((value) => /\p{L}/u.test(value), PASSWORD_HINT)
  .refine((value) => /\p{N}/u.test(value), PASSWORD_HINT)
  .refine((value) => /[^\p{L}\p{N}\s]/u.test(value), PASSWORD_HINT);

const emailSchema = z
  .string()
  .trim()
  .min(1, "Enter your email address.")
  .max(120, "Email must be 120 characters or fewer.")
  .pipe(z.email("Enter a valid email address."));

export const loginSchema = z.object({
  email: emailSchema,
  password: z.string().min(1, "Enter your password."),
});

export type LoginValues = z.infer<typeof loginSchema>;

function isPastDate(value: string): boolean {
  const date = new Date(`${value}T00:00:00+05:30`);
  return !Number.isNaN(date.getTime()) && date.getTime() < Date.now();
}

export const registerSchema = z
  .object({
    fullName: z
      .string()
      .trim()
      .min(3, "Full name must be 3 to 120 characters.")
      .max(120, "Full name must be 3 to 120 characters."),
    nic: z
      .string()
      .trim()
      .regex(/^([0-9]{9}[VvXx]|[0-9]{12})$/, "Enter a valid NIC: 9 digits and V or X, or 12 digits."),
    dateOfBirth: z
      .string()
      .min(1, "Enter your date of birth.")
      .refine(isPastDate, "Date of birth must be in the past."),
    gender: z.enum(["MALE", "FEMALE", "OTHER"], { error: "Select your gender." }),
    phone: z.string().trim().regex(/^07[0-9]{8}$/, "Enter a mobile number like 0771234567."),
    email: emailSchema,
    address: z
      .string()
      .trim()
      .min(5, "Address must be 5 to 255 characters.")
      .max(255, "Address must be 5 to 255 characters."),
    password: passwordSchema,
    confirmPassword: z.string().min(1, "Enter the password again."),
  })
  .refine((values) => values.password === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "The passwords do not match.",
  });

export type RegisterValues = z.infer<typeof registerSchema>;

export const changePasswordSchema = z
  .object({
    currentPassword: z.string().min(1, "Enter your current password."),
    newPassword: passwordSchema,
    confirmPassword: z.string().min(1, "Enter the new password again."),
  })
  .refine((values) => values.newPassword === values.confirmPassword, {
    path: ["confirmPassword"],
    message: "The passwords do not match.",
  })
  .refine((values) => values.newPassword !== values.currentPassword, {
    path: ["newPassword"],
    message: "Choose a password different from your current one.",
  });

export type ChangePasswordValues = z.infer<typeof changePasswordSchema>;

/** Only same-site paths are allowed after login, so ?next= cannot send users elsewhere. */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next || !next.startsWith("/") || next.startsWith("//") || next.startsWith("/\\")) return null;
  if (next.startsWith("/login") || next.startsWith("/register")) return null;
  return next;
}
