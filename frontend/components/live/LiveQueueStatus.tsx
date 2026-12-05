"use client";

import { useEffect, useRef, useState } from "react";

import { ConnectionStatus } from "@/components/live/ConnectionStatus";
import type { ConnectionStatus as ConnectionStatusValue, RealtimeSessionStatus } from "@/lib/types/realtime";

export type LiveQueueStatusProps = {
  nowServing: number;
  status: RealtimeSessionStatus;
  delayMinutes: number;
  updatedAt?: string | null;
  connection: ConnectionStatusValue;
  variant?: "panel" | "inline";
};

const SESSION_STATUS_META: Record<
  RealtimeSessionStatus,
  { label: string; className: string; liveDot?: boolean }
> = {
  SCHEDULED: {
    label: "Scheduled",
    className: "bg-[var(--color-surface-sunken,#f1f5f9)] text-[var(--color-ink-muted,#475569)]",
  },
  OPEN: {
    label: "Booking open",
    className: "bg-[var(--color-success-soft,#d1fae5)] text-[var(--color-success,#047857)]",
  },
  IN_PROGRESS: {
    label: "In progress",
    className: "bg-[var(--color-brand-soft,#e0f2fe)] text-[var(--color-brand-strong,#0c4a6e)]",
    liveDot: true,
  },
  COMPLETED: {
    label: "Completed",
    className: "bg-[var(--color-success-soft,#d1fae5)] text-[var(--color-success,#047857)]",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "bg-[var(--color-danger-soft,#ffe4e6)] text-[var(--color-danger,#be123c)]",
  },
};

function formatTime(iso: string | null | undefined): string | null {
  if (!iso) return null;
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-LK", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  }).format(date);
}

/**
 * Live "Now serving" queue readout with status badge, delay notice, and connection state (RT-01).
 */
export function LiveQueueStatus({
  nowServing,
  status,
  delayMinutes,
  updatedAt,
  connection,
  variant = "panel",
}: LiveQueueStatusProps) {
  const [flashing, setFlashing] = useState(false);
  const previousRef = useRef(nowServing);

  useEffect(() => {
    if (previousRef.current === nowServing) return;
    previousRef.current = nowServing;
    const startTimer = setTimeout(() => setFlashing(true), 0);
    const stopTimer = setTimeout(() => setFlashing(false), 1_200);
    return () => {
      clearTimeout(startTimer);
      clearTimeout(stopTimer);
    };
  }, [nowServing]);

  const badge = SESSION_STATUS_META[status] ?? SESSION_STATUS_META.SCHEDULED;
  const displayNumber = nowServing > 0 ? String(nowServing) : "–";
  const formattedUpdated = formatTime(updatedAt);

  if (variant === "inline") {
    return (
      <div
        className={`inline-flex flex-wrap items-center gap-2 rounded-md px-2 py-1 transition-colors duration-300 motion-reduce:transition-none ${
          flashing ? "bg-[var(--color-brand-soft,#e0f2fe)]" : ""
        }`}
      >
        <span className="text-xs font-medium text-[var(--color-ink-muted,#475569)]">
          Now serving
        </span>
        <span className="text-base font-bold tabular-nums text-[var(--color-brand,#0369a1)]">
          {displayNumber}
        </span>
        <span
          className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ${badge.className}`}
        >
          {badge.liveDot && (
            <span
              aria-hidden="true"
              className="inline-block size-2 rounded-full bg-[var(--color-success-dot,#10b981)]"
            />
          )}
          {badge.label}
        </span>
        {delayMinutes > 0 && (
          <span className="text-xs font-medium text-[var(--color-warning,#b45309)]">
            Running {delayMinutes} min late
          </span>
        )}
      </div>
    );
  }

  return (
    <div
      className={`rounded-lg border border-[var(--color-line,#e2e8f0)] p-4 sm:p-5 transition-colors duration-300 motion-reduce:transition-none ${
        flashing
          ? "bg-[var(--color-brand-soft,#e0f2fe)]"
          : "bg-[var(--color-surface,#ffffff)]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span
          className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ${badge.className}`}
        >
          {badge.liveDot && (
            <span
              aria-hidden="true"
              className="inline-block size-2 rounded-full bg-[var(--color-success-dot,#10b981)]"
            />
          )}
          {badge.label}
        </span>
        <div className="flex items-center gap-2">
          <ConnectionStatus status={connection} />
          {formattedUpdated && (
            <span className="text-xs text-[var(--color-ink-subtle,#64748b)]">
              Updated {formattedUpdated}
            </span>
          )}
        </div>
      </div>

      <div className="mt-3">
        <p className="text-xs font-medium text-[var(--color-ink-muted,#475569)]">
          Now serving
        </p>
        <p
          aria-live="polite"
          className="mt-1 text-6xl leading-none font-bold tracking-tight tabular-nums text-[var(--color-brand,#0369a1)]"
        >
          {displayNumber}
        </p>
      </div>

      {delayMinutes > 0 && (
        <p className="mt-3 inline-flex items-center gap-1.5 text-sm font-medium text-[var(--color-warning,#b45309)]">
          <svg
            width="16"
            height="16"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M5 22h14" />
            <path d="M5 2h14" />
            <path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22" />
            <path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2" />
          </svg>
          <span>Running {delayMinutes} min late</span>
        </p>
      )}
    </div>
  );
}
