import type { HTMLAttributes, ReactNode } from "react";

export type AlertProps = HTMLAttributes<HTMLDivElement> & {
  variant?: "info" | "success" | "warning" | "error";
  children: ReactNode;
};

const ALERT_CLASSES: Record<NonNullable<AlertProps["variant"]>, string> = {
  info: "border-blue-200 bg-blue-50 text-blue-900",
  success: "border-green-200 bg-green-50 text-green-900",
  warning: "border-amber-300 bg-amber-50 text-amber-950",
  error: "border-red-200 bg-red-50 text-red-900",
};

/** Displays a message with an appropriate live announcement role. */
export function Alert({
  variant = "info",
  className = "",
  children,
  ...props
}: AlertProps) {
  return (
    <div
      {...props}
      role={variant === "error" ? "alert" : "status"}
      className={`rounded-md border p-4 text-sm ${ALERT_CLASSES[variant]} ${className}`.trim()}
    >
      {children}
    </div>
  );
}
