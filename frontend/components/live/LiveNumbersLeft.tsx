"use client";

import { useEffect, useRef, useState } from "react";

import { ConnectionStatus } from "@/components/live/ConnectionStatus";
import { useAvailability } from "@/hooks/live/useAvailability";
import type { RealtimeSessionStatus } from "@/lib/types/realtime";

export type LiveNumbersLeftProps = {
  sessionId: number;
  initialNumbersLeft: number;
  maxPatients: number;
  initialActiveCount?: number;
  initialLastIssuedNumber?: number;
  initialStatus: RealtimeSessionStatus;
  onChange?: (numbersLeft: number, status: RealtimeSessionStatus) => void;
  compact?: boolean;
};

/**
 * Live session availability readout and progress bar (RT-02).
 * Flashes briefly on live updates and respects prefers-reduced-motion.
 */
export function LiveNumbersLeft({
  sessionId,
  initialNumbersLeft,
  maxPatients,
  initialActiveCount = 0,
  initialLastIssuedNumber = 0,
  initialStatus,
  onChange,
  compact = false,
}: LiveNumbersLeftProps) {
  const { numbersLeft, status, connection } = useAvailability(sessionId, {
    numbersLeft: initialNumbersLeft,
    activeCount: initialActiveCount,
    maxPatients,
    lastIssuedNumber: initialLastIssuedNumber,
    status: initialStatus,
  });

  const [flashing, setFlashing] = useState(false);
  const previousRef = useRef(numbersLeft);

  useEffect(() => {
    onChange?.(numbersLeft, status);
  }, [numbersLeft, status, onChange]);

  useEffect(() => {
    if (previousRef.current === numbersLeft) return;
    previousRef.current = numbersLeft;
    const startTimer = setTimeout(() => setFlashing(true), 0);
    const stopTimer = setTimeout(() => setFlashing(false), 1_200);
    return () => {
      clearTimeout(startTimer);
      clearTimeout(stopTimer);
    };
  }, [numbersLeft]);

  const ratio = maxPatients > 0 ? Math.max(0, Math.min(1, numbersLeft / maxPatients)) : 0;
  const isFull = numbersLeft <= 0;
  const isLow = !isFull && ratio <= 0.2;

  const barColor = isFull
    ? "bg-[var(--color-danger,#be123c)]"
    : isLow
      ? "bg-[var(--color-warning,#b45309)]"
      : "bg-[var(--color-brand,#0369a1)]";

  if (compact) {
    return (
      <span
        className={`inline-flex items-center gap-1.5 rounded-md px-1.5 py-0.5 text-sm font-semibold tabular-nums transition-colors duration-300 motion-reduce:transition-none ${
          flashing ? "bg-[var(--color-brand-soft,#e0f2fe)]" : ""
        }`}
      >
        <span
          className={
            isFull
              ? "text-[var(--color-danger,#be123c)]"
              : isLow
                ? "text-[var(--color-warning,#b45309)]"
                : "text-[var(--color-ink-strong,#0f172a)]"
          }
        >
          {isFull ? "Fully booked" : `${numbersLeft} left`}
        </span>
      </span>
    );
  }

  return (
    <div
      className={`rounded-lg border border-[var(--color-line,#e2e8f0)] p-4 transition-colors duration-300 motion-reduce:transition-none ${
        flashing
          ? "bg-[var(--color-brand-soft,#e0f2fe)]"
          : "bg-[var(--color-surface,#ffffff)]"
      }`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-medium text-[var(--color-ink-muted,#475569)]">
          Numbers left
        </span>
        <ConnectionStatus status={connection} />
      </div>

      <div className="mt-1 flex flex-wrap items-baseline gap-2" aria-live="polite">
        <span className="text-3xl font-semibold tabular-nums text-[var(--color-ink-strong,#0f172a)]">
          {numbersLeft}
        </span>
        <span className="text-sm text-[var(--color-ink-muted,#475569)]">
          of {maxPatients}
        </span>
        {isFull && (
          <span className="ml-auto inline-flex h-6 items-center rounded-full bg-[var(--color-danger-soft,#ffe4e6)] px-2.5 text-xs font-semibold text-[var(--color-danger,#be123c)]">
            Fully booked
          </span>
        )}
      </div>

      <div
        className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[var(--color-line-strong,#cbd5e1)]"
        role="progressbar"
        aria-valuenow={numbersLeft}
        aria-valuemin={0}
        aria-valuemax={maxPatients}
        aria-label="Appointment numbers remaining"
      >
        <div
          className={`h-full rounded-full transition-all duration-300 motion-reduce:transition-none ${barColor}`}
          style={{ width: `${Math.round(ratio * 100)}%` }}
        />
      </div>
    </div>
  );
}
