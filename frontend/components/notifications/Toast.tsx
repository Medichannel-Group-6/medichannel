"use client";

import Link from "next/link";

import type { NotificationDto } from "@/lib/types/realtime";

export type ToastProps = {
  items: NotificationDto[];
  onDismiss: (id: number) => void;
};

/**
 * Floating live notification toast region (bottom-right, z-60, polite aria-live).
 */
export function Toast({ items, onDismiss }: ToastProps) {
  if (items.length === 0) return null;

  return (
    <div
      aria-live="polite"
      aria-relevant="additions"
      className="pointer-events-none fixed right-4 bottom-4 z-[60] flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2"
    >
      {items.map((item) => (
        <div
          key={item.id}
          role="status"
          className="pointer-events-auto flex items-start gap-3 rounded-lg bg-[var(--color-surface-inverse,#0f172a)] px-4 py-3 text-sm text-[var(--color-ink-inverse,#ffffff)] shadow-lg"
        >
          <div className="min-w-0 flex-1">
            <p className="font-semibold">{item.title}</p>
            <p className="mt-0.5 text-xs text-[var(--color-line-strong,#cbd5e1)]">
              {item.message}
            </p>
            {item.appointmentId && (
              <Link
                href={`/patient/appointments/${item.appointmentId}`}
                onClick={() => onDismiss(item.id)}
                className="mt-1.5 inline-block text-xs font-semibold underline underline-offset-2"
              >
                View appointment
              </Link>
            )}
          </div>
          <button
            type="button"
            onClick={() => onDismiss(item.id)}
            aria-label="Dismiss notification"
            className="inline-flex size-7 shrink-0 items-center justify-center rounded-md text-[var(--color-line-strong,#cbd5e1)] hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
          >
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
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>
      ))}
    </div>
  );
}
