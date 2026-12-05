"use client";

export type TypingIndicatorProps = {
  label: string;
};

/** Animated typing indicator for consultation chat, respecting prefers-reduced-motion. */
export function TypingIndicator({ label }: TypingIndicatorProps) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="inline-flex items-center gap-2 text-xs font-medium text-[var(--color-ink-muted,#475569)]"
    >
      <span aria-hidden="true" className="inline-flex items-center gap-1">
        <span className="size-1.5 animate-bounce rounded-full bg-[var(--color-brand,#0369a1)] [animation-delay:0ms] motion-reduce:animate-none" />
        <span className="size-1.5 animate-bounce rounded-full bg-[var(--color-brand,#0369a1)] [animation-delay:150ms] motion-reduce:animate-none" />
        <span className="size-1.5 animate-bounce rounded-full bg-[var(--color-brand,#0369a1)] [animation-delay:300ms] motion-reduce:animate-none" />
      </span>
      <span>{label} is typing…</span>
    </div>
  );
}
