"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { api } from "@/lib/api";
import type { RealtimeSessionStatus } from "@/lib/types/realtime";

export type DoctorSessionSummary = {
  id: number;
  sessionDate: string;
  startTime: string;
  endTime: string;
  sessionType: "PHYSICAL" | "ONLINE";
  roomName?: string | null;
  roomCode?: string | null;
  status: RealtimeSessionStatus;
  maxPatients: number;
  lastIssuedNumber?: number;
  bookedCount?: number;
  completedCount?: number;
  nowServing?: number;
  nowServingNumber?: number;
  delayMinutes?: number;
};

type SessionListPayload = DoctorSessionSummary[] | { items?: DoctorSessionSummary[] };

const STATUS_BADGE: Record<RealtimeSessionStatus, { label: string; className: string; live?: boolean }> = {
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
    live: true,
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

function colomboDateOffset(days: number): string {
  const date = new Date(Date.now() + days * 24 * 60 * 60 * 1000);
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Colombo",
  }).formatToParts(date);
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function formatDateHeading(isoDate: string, today: string): string {
  const parsed = new Date(`${isoDate}T00:00:00+05:30`);
  if (Number.isNaN(parsed.getTime())) return isoDate;
  const formatted = new Intl.DateTimeFormat("en-LK", {
    weekday: "short",
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Colombo",
  }).format(parsed);
  return isoDate === today ? `Today · ${formatted}` : formatted;
}

function formatClockTime(time: string): string {
  const [hStr, mStr] = time.split(":");
  const h = Number(hStr);
  const m = Number(mStr);
  if (Number.isNaN(h) || Number.isNaN(m)) return time;
  const period = h >= 12 ? "PM" : "AM";
  const hour12 = h % 12 === 0 ? 12 : h % 12;
  return `${hour12}:${String(m).padStart(2, "0")} ${period}`;
}

async function fetchDoctorSessions(from: string, to: string): Promise<DoctorSessionSummary[]> {
  const data = await api.get<SessionListPayload>(`/doctor/sessions?from=${from}&to=${to}`);
  return Array.isArray(data) ? data : (data.items ?? []);
}

export function DoctorSessionList() {
  const today = colomboDateOffset(0);
  const endDate = colomboDateOffset(14);
  const [sessions, setSessions] = useState<DoctorSessionSummary[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setLoading(true);
    try {
      setSessions(await fetchDoctorSessions(today, endDate));
    } catch {
      setError("Could not load your sessions. Please try again.");
    } finally {
      setLoading(false);
    }
  }, [today, endDate]);

  useEffect(() => {
    let active = true;
    fetchDoctorSessions(today, endDate)
      .then((list) => {
        if (!active) return;
        setSessions(list);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setError("Could not load your sessions. Please try again.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [today, endDate]);

  const sorted = [...sessions].sort((a, b) => {
    const aToday = a.sessionDate === today ? 0 : 1;
    const bToday = b.sessionDate === today ? 0 : 1;
    if (aToday !== bToday) return aToday - bToday;
    return `${a.sessionDate} ${a.startTime}`.localeCompare(`${b.sessionDate} ${b.startTime}`);
  });

  const grouped = new Map<string, DoctorSessionSummary[]>();
  for (const session of sorted) {
    const list = grouped.get(session.sessionDate) ?? [];
    list.push(session);
    grouped.set(session.sessionDate, list);
  }

  const todayCount = grouped.get(today)?.length ?? 0;

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-ink-strong,#0f172a)]">
            My sessions
          </h1>
          <p className="mt-1 text-sm text-[var(--color-ink-muted,#475569)]">
            {loading
              ? "Loading your upcoming schedule…"
              : todayCount === 1
                ? "You have 1 session today."
                : `You have ${todayCount} sessions today.`}
          </p>
        </div>
      </header>

      {loading && (
        <div className="grid gap-4 sm:grid-cols-2">
          {[1, 2].map((n) => (
            <div
              key={n}
              className="h-44 animate-pulse rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] p-5 motion-reduce:animate-none"
            />
          ))}
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--color-danger-soft,#ffe4e6)] px-4 py-3 text-sm text-[var(--color-danger,#be123c)]"
        >
          <span>{error}</span>
          <button
            type="button"
            onClick={() => void load()}
            className="inline-flex h-8 items-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-3 text-xs font-semibold text-[var(--color-ink,#1e293b)] hover:bg-[var(--color-surface-sunken,#f1f5f9)]"
          >
            Try again
          </button>
        </div>
      )}

      {!loading && !error && sorted.length === 0 && (
        <div className="rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] px-6 py-12 text-center shadow-sm">
          <h2 className="text-base font-semibold text-[var(--color-ink-strong,#0f172a)]">
            No sessions in the next 14 days
          </h2>
          <p className="mt-1 text-sm text-[var(--color-ink-muted,#475569)]">
            Sessions the hospital schedules for you will appear here.
          </p>
        </div>
      )}

      {!loading && !error && sorted.length > 0 && (
        <div className="space-y-8">
          {Array.from(grouped.entries()).map(([date, daySessions]) => (
            <section key={date} className="space-y-3">
              <h2 className="text-lg font-semibold text-[var(--color-ink-strong,#0f172a)]">
                {formatDateHeading(date, today)}
              </h2>
              <div className="grid gap-4 md:grid-cols-2">
                {daySessions.map((session) => {
                  const statusMeta = STATUS_BADGE[session.status] ?? STATUS_BADGE.SCHEDULED;
                  const booked = session.bookedCount ?? session.lastIssuedNumber ?? 0;
                  const completed = session.completedCount ?? 0;
                  const nowServing = session.nowServing ?? session.nowServingNumber ?? 0;
                  const delay = session.delayMinutes ?? 0;
                  const isInProgress = session.status === "IN_PROGRESS";

                  return (
                    <article
                      key={session.id}
                      className={`flex flex-col justify-between rounded-lg border bg-[var(--color-surface,#ffffff)] shadow-sm ${
                        isInProgress
                          ? "border-[var(--color-brand-soft,#e0f2fe)] ring-1 ring-[var(--color-brand-soft,#e0f2fe)]"
                          : "border-[var(--color-line,#e2e8f0)]"
                      }`}
                    >
                      <div className="p-4 sm:p-5">
                        <div className="flex flex-wrap items-start justify-between gap-2">
                          <div>
                            <h3 className="text-base font-semibold text-[var(--color-ink-strong,#0f172a)]">
                              {formatClockTime(session.startTime)} – {formatClockTime(session.endTime)}
                            </h3>
                            <p className="mt-0.5 text-sm text-[var(--color-ink-muted,#475569)]">
                              {session.sessionType === "ONLINE"
                                ? `Online · ${booked} booked of ${session.maxPatients}`
                                : `${session.roomName ?? session.roomCode ?? "Consultation room"} · ${booked} of ${session.maxPatients} patients`}
                            </p>
                          </div>
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span
                              className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ${
                                session.sessionType === "ONLINE"
                                  ? "bg-[var(--color-accent-soft,#ede9fe)] text-[var(--color-accent,#6d28d9)]"
                                  : "bg-[var(--color-surface-sunken,#f1f5f9)] text-[var(--color-ink-muted,#475569)]"
                              }`}
                            >
                              {session.sessionType === "ONLINE" ? "Online" : "In person"}
                            </span>
                            <span
                              className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold whitespace-nowrap ${statusMeta.className}`}
                            >
                              {statusMeta.live && (
                                <span
                                  aria-hidden="true"
                                  className="inline-block size-2 rounded-full bg-[var(--color-success-dot,#10b981)]"
                                />
                              )}
                              {statusMeta.label}
                            </span>
                          </div>
                        </div>

                        <dl className="mt-4 grid grid-cols-3 gap-3 border-t border-[var(--color-line,#e2e8f0)] pt-4">
                          <div>
                            <dt className="text-xs font-medium text-[var(--color-ink-muted,#475569)]">
                              Now serving
                            </dt>
                            <dd className="mt-0.5 text-2xl font-semibold tabular-nums text-[var(--color-brand,#0369a1)]">
                              {nowServing > 0 ? nowServing : "–"}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-medium text-[var(--color-ink-muted,#475569)]">
                              Booked
                            </dt>
                            <dd className="mt-0.5 text-2xl font-semibold tabular-nums text-[var(--color-ink-strong,#0f172a)]">
                              {booked}
                            </dd>
                          </div>
                          <div>
                            <dt className="text-xs font-medium text-[var(--color-ink-muted,#475569)]">
                              Completed
                            </dt>
                            <dd className="mt-0.5 text-2xl font-semibold tabular-nums text-[var(--color-ink-strong,#0f172a)]">
                              {completed}
                            </dd>
                          </div>
                        </dl>

                        {delay > 0 && (
                          <p className="mt-3 text-xs font-semibold text-[var(--color-warning,#b45309)]">
                            Running {delay} min late
                          </p>
                        )}
                      </div>

                      <div className="flex items-center justify-end gap-2 rounded-b-lg border-t border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface-muted,#f8fafc)] px-4 py-3 sm:px-5">
                        <Link
                          href={`/doctor/sessions/${session.id}`}
                          className={`inline-flex h-10 items-center justify-center rounded-md px-4 text-sm font-semibold whitespace-nowrap transition-colors ${
                            isInProgress
                              ? "bg-[var(--color-brand,#0369a1)] text-white hover:bg-[var(--color-brand-hover,#075985)]"
                              : "border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] text-[var(--color-ink,#1e293b)] hover:bg-[var(--color-surface-sunken,#f1f5f9)]"
                          }`}
                        >
                          {isInProgress ? "Continue session" : "View patients"}
                        </Link>
                      </div>
                    </article>
                  );
                })}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
