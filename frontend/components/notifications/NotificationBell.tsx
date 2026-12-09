"use client";

import { useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";

import { Toast } from "@/components/notifications/Toast";
import { useNotifications } from "@/hooks/live/useNotifications";
import type { NotificationDto, NotificationType } from "@/lib/types/realtime";

function NotificationIcon({ type }: { type: NotificationType }) {
  const common = {
    width: 18,
    height: 18,
    viewBox: "0 0 24 24",
    fill: "none",
    stroke: "currentColor",
    strokeWidth: 2,
    strokeLinecap: "round" as const,
    strokeLinejoin: "round" as const,
    "aria-hidden": true as const,
  };

  switch (type) {
    case "CALLED":
      return (
        <svg {...common}>
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
      );
    case "THREE_AWAY":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
          <polyline points="12 6 12 12 16 14" />
        </svg>
      );
    case "SESSION_DELAYED":
      return (
        <svg {...common}>
          <path d="M5 22h14" />
          <path d="M5 2h14" />
          <path d="M17 22v-4.172a2 2 0 0 0-.586-1.414L12 12l-4.414 4.414A2 2 0 0 0 7 17.828V22" />
          <path d="M7 2v4.172a2 2 0 0 0 .586 1.414L12 12l4.414-4.414A2 2 0 0 0 17 6.172V2" />
        </svg>
      );
    case "SESSION_CANCELLED":
      return (
        <svg {...common}>
          <circle cx="12" cy="12" r="10" />
          <path d="m15 9-6 6" />
          <path d="m9 9 6 6" />
        </svg>
      );
    case "CONSULTATION_STARTED":
      return (
        <svg {...common}>
          <path d="m16 13 5.223 3.482a.5.5 0 0 0 .777-.416V7.87a.5.5 0 0 0-.752-.432L16 10.5" />
          <rect x="2" y="6" width="14" height="12" rx="2" />
        </svg>
      );
  }
}

function formatTimestamp(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return new Intl.DateTimeFormat("en-LK", {
    day: "numeric",
    month: "short",
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  }).format(date);
}

/**
 * Topbar notification bell with unread counter, dropdown list, and live toast region (RT-04).
 */
export function NotificationBell() {
  const router = useRouter();
  const { items, unreadCount, loading, error, toasts, dismissToast, markRead, markAllRead, refresh } =
    useNotifications();
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (!open) return;
    function handlePointerDown(event: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(event.target as Node)) {
        setOpen(false);
      }
    }
    function handleKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") setOpen(false);
    }
    document.addEventListener("mousedown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("mousedown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const badgeText = unreadCount > 9 ? "9+" : String(unreadCount);

  async function handleItemClick(item: NotificationDto) {
    if (!item.read) {
      await markRead(item.id);
    }
    setOpen(false);
    if (item.appointmentId) {
      router.push(`/patient/appointments/${item.appointmentId}`);
    }
  }

  return (
    <>
      <div ref={containerRef} className="relative">
        <button
          type="button"
          onClick={() => setOpen((prev) => !prev)}
          aria-expanded={open}
          aria-haspopup="dialog"
          aria-label={
            unreadCount > 0
              ? `Notifications (${unreadCount} unread)`
              : "Notifications"
          }
          className="relative inline-flex size-11 items-center justify-center rounded-md text-[var(--color-ink,#1e293b)] hover:bg-[var(--color-surface-sunken,#f1f5f9)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--color-brand,#0369a1)]"
        >
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            strokeLinejoin="round"
            aria-hidden="true"
          >
            <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
            <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
          </svg>
          {unreadCount > 0 && (
            <span className="absolute top-1.5 right-1.5 inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-[var(--color-danger,#be123c)] px-1 text-[11px] leading-none font-semibold text-white">
              {badgeText}
            </span>
          )}
        </button>

        {open && (
          <div
            role="dialog"
            aria-label="Notifications"
            className="absolute right-0 z-50 mt-2 w-[calc(100vw-2rem)] max-w-sm overflow-hidden rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] shadow-lg"
          >
            <div className="flex items-center justify-between border-b border-[var(--color-line,#e2e8f0)] px-4 py-3">
              <h2 className="text-sm font-semibold text-[var(--color-ink-strong,#0f172a)]">
                Notifications
              </h2>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllRead()}
                  className="text-xs font-semibold text-[var(--color-brand,#0369a1)] hover:text-[var(--color-brand-hover,#075985)]"
                >
                  Mark all as read
                </button>
              )}
            </div>

            <div className="max-h-96 overflow-y-auto">
              {loading && (
                <div className="p-4 text-sm text-[var(--color-ink-muted,#475569)]">
                  Loading notifications…
                </div>
              )}

              {!loading && error && (
                <div className="p-4 text-sm text-[var(--color-danger,#be123c)]">
                  <p>{error}</p>
                  <button
                    type="button"
                    onClick={() => void refresh()}
                    className="mt-2 text-xs font-semibold text-[var(--color-brand,#0369a1)] underline"
                  >
                    Try again
                  </button>
                </div>
              )}

              {!loading && !error && items.length === 0 && (
                <div className="px-4 py-8 text-center">
                  <p className="text-sm font-semibold text-[var(--color-ink-strong,#0f172a)]">
                    No notifications
                  </p>
                  <p className="mt-1 text-xs text-[var(--color-ink-muted,#475569)]">
                    We will tell you here when your number is close.
                  </p>
                </div>
              )}

              {!loading && !error && items.length > 0 && (
                <ul className="divide-y divide-[var(--color-line,#e2e8f0)]">
                  {items.map((item) => (
                    <li key={item.id}>
                      <button
                        type="button"
                        onClick={() => void handleItemClick(item)}
                        className={`flex w-full items-start gap-3 px-4 py-3 text-left transition-colors hover:bg-[var(--color-surface-muted,#f8fafc)] ${
                          item.read ? "" : "bg-[var(--color-brand-subtle,#f0f9ff)]"
                        }`}
                      >
                        <span
                          className={`mt-0.5 shrink-0 ${
                            item.type === "SESSION_CANCELLED"
                              ? "text-[var(--color-danger,#be123c)]"
                              : item.type === "SESSION_DELAYED"
                                ? "text-[var(--color-warning,#b45309)]"
                                : item.type === "CONSULTATION_STARTED"
                                  ? "text-[var(--color-accent,#6d28d9)]"
                                  : "text-[var(--color-brand,#0369a1)]"
                          }`}
                        >
                          <NotificationIcon type={item.type} />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="flex items-center justify-between gap-2">
                            <span className="text-sm font-semibold text-[var(--color-ink-strong,#0f172a)]">
                              {item.title}
                            </span>
                            {!item.read && (
                              <span
                                aria-label="Unread"
                                className="inline-block size-2 shrink-0 rounded-full bg-[var(--color-brand,#0369a1)]"
                              />
                            )}
                          </span>
                          <span className="mt-0.5 block text-xs text-[var(--color-ink-muted,#475569)]">
                            {item.message}
                          </span>
                          <span className="mt-1 block text-[11px] text-[var(--color-ink-subtle,#64748b)]">
                            {formatTimestamp(item.createdAt)}
                          </span>
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        )}
      </div>
      <Toast items={toasts} onDismiss={dismissToast} />
    </>
  );
}
