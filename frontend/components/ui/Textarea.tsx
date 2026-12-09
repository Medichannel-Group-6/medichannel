import { forwardRef, type TextareaHTMLAttributes } from "react";

export type TextareaProps = TextareaHTMLAttributes<HTMLTextAreaElement> & {
  error?: string | boolean;
};

/** A styled native textarea that works with refs and form libraries. */
export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  function Textarea({ className = "", error, ...props }, ref) {
    return (
      <textarea
        {...props}
        ref={ref}
        aria-invalid={error ? true : props["aria-invalid"]}
        className={`w-full rounded-md border bg-white px-3 py-2 text-sm text-slate-900 shadow-sm outline-none placeholder:text-slate-400 focus-visible:ring-2 disabled:cursor-not-allowed disabled:bg-slate-100 disabled:text-slate-500 ${
          error
            ? "border-red-600 focus-visible:border-red-600 focus-visible:ring-red-200"
            : "border-slate-300 focus-visible:border-blue-700 focus-visible:ring-blue-200"
        } ${className}`.trim()}
      />
    );
  },
);
