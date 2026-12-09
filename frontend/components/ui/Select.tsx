import { forwardRef, type SelectHTMLAttributes } from "react";

export type SelectProps = SelectHTMLAttributes<HTMLSelectElement> & {
  error?: string | boolean;
};

/** A styled native select that works with refs and form libraries. */
export const Select = forwardRef<HTMLSelectElement, SelectProps>(function Select(
  { className = "", error, children, ...props },
  ref,
) {
  return (
    <select
      {...props}
      ref={ref}
      aria-invalid={error ? true : props["aria-invalid"]}
      className={`min-h-10 w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none focus-visible:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 ${
        error
          ? "border-red-600 focus-visible:border-red-600 focus-visible:ring-red-200"
          : "border-slate-300 focus-visible:border-blue-700 focus-visible:ring-blue-200"
      } ${className}`.trim()}
    >
      {children}
    </select>
  );
});
