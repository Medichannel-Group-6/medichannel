"use client";

import type { ConnectionStatus as ConnectionStatusValue } from "@/lib/types/realtime";

export type ConnectionStatusProps = {
  status: ConnectionStatusValue;
  className?: string;
};

const STATUS_META: Record<
  ConnectionStatusValue,
  { label: string; dotClassName: string }
> = {
  connected: {
    label: "Live",
    dotClassName: "bg-[var(--color-success-dot,#10b981)]",
  },
  connecting: {
    label: "Reconnecting…",
    dotClassName: "bg-[var(--color-warning,#b45309)] animate-pulse motion-reduce:animate-none",
  },
  disconnected: {
    label: "Offline",
    dotClassName: "bg-[var(--color-danger-dot,#f43f5e)]",
  },
};

/**
 * Quiet informational indicator of the STOMP WebSocket connection state.
 * Always pairs the coloured dot with text so status never relies on colour alone.
 */
export function ConnectionStatus({ status, className = "" }: ConnectionStatusProps) {
  const { label, dotClassName } = STATUS_META[status];

  return (
    <span
      role="status"
      aria-live="polite"
      className={`inline-flex items-center gap-1.5 text-xs font-medium whitespace-nowrap text-[var(--color-ink-muted,#475569)] ${className}`.trim()}
    >
      <span
        aria-hidden="true"
        className={`inline-block size-2 shrink-0 rounded-full ${dotClassName}`}
      />
      <span>{label}</span>
    </span>
  );
}
