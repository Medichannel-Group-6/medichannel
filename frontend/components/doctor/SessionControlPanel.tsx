"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import {
  PatientQueueTable,
  type DoctorPatientRow,
  type DoctorSessionMeta,
} from "@/components/doctor/PatientQueueTable";
import { ConnectionStatus } from "@/components/live/ConnectionStatus";
import { useSessionQueue } from "@/hooks/live/useSessionQueue";
import { ApiError, api } from "@/lib/api";
import type { RealtimeSessionStatus } from "@/lib/types/realtime";

type QueueActionResult = {
  sessionId: number;
  nowServing: number;
  calledAppointmentId: number | null;
};

function todayColombo(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    timeZone: "Asia/Colombo",
  }).formatToParts(new Date());
  const y = parts.find((p) => p.type === "year")?.value ?? "2026";
  const m = parts.find((p) => p.type === "month")?.value ?? "01";
  const d = parts.find((p) => p.type === "day")?.value ?? "01";
  return `${y}-${m}-${d}`;
}

function friendlyQueueError(err: unknown): string {
  if (err instanceof ApiError) {
    if (err.status === 404) {
      return "No patients are waiting.";
    }
    if (err.status === 409) {
      if (err.message && err.message.trim().length > 0) {
        return err.message;
      }
      return "Finish the current patient first.";
    }
    if (err.status === 403) {
      return "You do not have permission to manage this session.";
    }
    return err.message;
  }
  return "Action could not be completed. Please try again.";
}

const SESSION_BADGE: Record<RealtimeSessionStatus, { label: string; className: string; live?: boolean }> = {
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

async function loadSessionWorkspace(sessionId: number): Promise<{
  session: DoctorSessionMeta | null;
  patients: DoctorPatientRow[];
}> {
  const [patients, session] = await Promise.all([
    api.get<DoctorPatientRow[]>(`/doctor/sessions/${sessionId}/patients`),
    api.get<DoctorSessionMeta>(`/public/sessions/${sessionId}`).catch(() => null),
  ]);
  return { session, patients };
}

/**
 * Live doctor session control panel + patient queue table with tablet-sized touch targets.
 */
export function SessionControlPanel({ sessionId }: { sessionId: number }) {
  const [session, setSession] = useState<DoctorSessionMeta | null>(null);
  const [rows, setRows] = useState<DoctorPatientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [actionAlert, setActionAlert] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const [busyAppointmentId, setBusyAppointmentId] = useState<number | null>(null);
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  const liveQueue = useSessionQueue(sessionId, {
    nowServing: session?.nowServing ?? session?.nowServingNumber ?? 0,
    status: session?.status ?? "OPEN",
    delayMinutes: session?.delayMinutes ?? 0,
  });

  const refresh = useCallback(async () => {
    setLoadError(null);
    try {
      const data = await loadSessionWorkspace(sessionId);
      setSession(data.session);
      setRows(data.patients);
    } catch (err) {
      setLoadError(friendlyQueueError(err));
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    let active = true;
    loadSessionWorkspace(sessionId)
      .then((data) => {
        if (!active) return;
        setSession(data.session);
        setRows(data.patients);
        setLoadError(null);
      })
      .catch((err) => {
        if (!active) return;
        setLoadError(friendlyQueueError(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sessionId, liveQueue.nowServing, liveQueue.status, liveQueue.delayMinutes, liveQueue.updatedAt]);

  async function runAction(fn: () => Promise<QueueActionResult>, appointmentId?: number) {
    setActionAlert(null);
    setBusy(true);
    setBusyAppointmentId(appointmentId ?? null);
    try {
      await fn();
      await refresh();
    } catch (err) {
      setActionAlert(friendlyQueueError(err));
    } finally {
      setBusy(false);
      setBusyAppointmentId(null);
    }
  }

  const effectiveStatus = liveQueue.status;
  const sessionType = session?.sessionType ?? rows[0]?.sessionType ?? "PHYSICAL";
  const currentPatient = rows.find((r) => r.status === "IN_CONSULTATION") ?? null;
  const waitingCount = rows.filter((r) =>
    sessionType === "ONLINE" ? r.status === "BOOKED" : r.status === "ARRIVED",
  ).length;
  const seenCount = rows.filter((r) => r.status === "COMPLETED").length;
  const totalCount = session?.maxPatients ?? rows.length;
  const isToday = !session?.sessionDate || session.sessionDate === todayColombo();
  const canStartSession = effectiveStatus === "OPEN" && isToday;
  const isInProgress = effectiveStatus === "IN_PROGRESS";
  const badge = SESSION_BADGE[effectiveStatus] ?? SESSION_BADGE.OPEN;

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-[var(--color-ink-muted,#475569)]">
        <Link href="/doctor" className="font-medium text-[var(--color-brand,#0369a1)] hover:underline">
          My sessions
        </Link>
        <span className="mx-2" aria-hidden="true">›</span>
        <span>{session?.roomName ? `Session · ${session.roomName}` : `Session #${sessionId}`}</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex h-6 items-center gap-1.5 rounded-full px-2.5 text-xs font-semibold ${badge.className}`}
            >
              {badge.live && (
                <span
                  aria-hidden="true"
                  className="inline-block size-2 rounded-full bg-[var(--color-success-dot,#10b981)]"
                />
              )}
              {badge.label}
            </span>
            <span
              className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold ${
                sessionType === "ONLINE"
                  ? "bg-[var(--color-accent-soft,#ede9fe)] text-[var(--color-accent,#6d28d9)]"
                  : "bg-[var(--color-surface-sunken,#f1f5f9)] text-[var(--color-ink-muted,#475569)]"
              }`}
            >
              {sessionType === "ONLINE" ? "Online" : "In person"}
            </span>
          </div>
          <h1 className="text-2xl font-semibold text-[var(--color-ink-strong,#0f172a)]">
            {session?.roomName
              ? `Session · ${session.roomName}`
              : sessionType === "ONLINE"
                ? "Online consultation session"
                : `Session #${sessionId}`}
          </h1>
          {session && (
            <p className="text-sm text-[var(--color-ink-muted,#475569)]">
              {session.sessionDate} · {session.startTime} – {session.endTime}
              {session.minutesPerPatient ? ` · ${session.minutesPerPatient} min per patient` : ""}
              {liveQueue.delayMinutes > 0 ? ` · Running ${liveQueue.delayMinutes} min late` : ""}
            </p>
          )}
        </div>
        <ConnectionStatus status={liveQueue.connection} />
      </header>

      <section
        aria-label="Session controls"
        className="rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] shadow-sm"
      >
        <div className="p-4 sm:p-5">
          {actionAlert && (
            <div
              role="alert"
              className="mb-4 flex items-center justify-between gap-3 rounded-lg bg-[var(--color-warning-soft,#fef3c7)] px-4 py-3 text-sm font-medium text-[var(--color-warning,#b45309)]"
            >
              <span>{actionAlert}</span>
              <button
                type="button"
                onClick={() => setActionAlert(null)}
                className="text-xs font-semibold underline"
              >
                Dismiss
              </button>
            </div>
          )}

          <div className="grid gap-6 lg:grid-cols-[1fr_auto] lg:items-center">
            <div className="grid grid-cols-3 gap-4">
              <div>
                <p className="text-xs font-medium text-[var(--color-ink-muted,#475569)]">
                  Now serving
                </p>
                <p
                  aria-live="polite"
                  className="mt-1 text-5xl leading-none font-bold tracking-tight tabular-nums text-[var(--color-brand,#0369a1)] sm:text-6xl"
                >
                  {liveQueue.nowServing > 0 ? liveQueue.nowServing : "–"}
                </p>
                {currentPatient && (
                  <p className="mt-1.5 text-sm font-medium text-[var(--color-ink-strong,#0f172a)]">
                    {currentPatient.patientName}
                  </p>
                )}
              </div>

              <div>
                <p className="text-xs font-medium text-[var(--color-ink-muted,#475569)]">
                  {sessionType === "ONLINE" ? "Waiting (booked)" : "Waiting (arrived)"}
                </p>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-[var(--color-ink-strong,#0f172a)]">
                  {waitingCount}
                </p>
              </div>

              <div>
                <p className="text-xs font-medium text-[var(--color-ink-muted,#475569)]">
                  Seen
                </p>
                <p className="mt-2 text-3xl font-semibold tabular-nums text-[var(--color-ink-strong,#0f172a)]">
                  {seenCount}
                  <span className="ml-1 text-sm font-normal text-[var(--color-ink-muted,#475569)]">
                    of {totalCount}
                  </span>
                </p>
              </div>
            </div>

            <div className="flex flex-col gap-2 sm:min-w-72">
              {canStartSession && (
                <button
                  type="button"
                  disabled={busy}
                  onClick={() =>
                    void runAction(() =>
                      api.post<QueueActionResult>(`/doctor/sessions/${sessionId}/start`),
                    )
                  }
                  className="inline-flex h-12 w-full items-center justify-center rounded-md bg-[var(--color-brand,#0369a1)] px-6 text-base font-semibold text-white hover:bg-[var(--color-brand-hover,#075985)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  {busy ? "Starting…" : "Start session"}
                </button>
              )}

              {isInProgress && (
                <>
                  <button
                    type="button"
                    disabled={busy || Boolean(currentPatient) || waitingCount === 0}
                    onClick={() =>
                      void runAction(() =>
                        api.post<QueueActionResult>(`/doctor/sessions/${sessionId}/call-next`),
                      )
                    }
                    className="inline-flex h-12 w-full items-center justify-center rounded-md bg-[var(--color-brand,#0369a1)] px-6 text-base font-semibold text-white hover:bg-[var(--color-brand-hover,#075985)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    {busy ? "Calling…" : "Call next patient"}
                  </button>
                  <button
                    type="button"
                    disabled={busy || Boolean(currentPatient)}
                    onClick={() => setConfirmEndOpen(true)}
                    className="inline-flex h-12 w-full items-center justify-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-6 text-base font-semibold text-[var(--color-danger,#be123c)] hover:bg-[var(--color-danger-soft,#ffe4e6)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    End session
                  </button>
                </>
              )}
            </div>
          </div>

          {currentPatient && (
            <div className="mt-5 rounded-lg border border-[var(--color-brand-soft,#e0f2fe)] bg-[var(--color-brand-subtle,#f0f9ff)] p-4">
              <div className="flex flex-wrap items-start justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-semibold uppercase tracking-wide text-[var(--color-brand,#0369a1)]">
                    Current patient · Number {currentPatient.appointmentNumber}
                  </p>
                  <p className="text-lg font-semibold text-[var(--color-ink-strong,#0f172a)]">
                    {currentPatient.patientName}
                  </p>
                  <p className="text-sm text-[var(--color-ink-muted,#475569)]">
                    Reason for visit:{" "}
                    {currentPatient.reason && currentPatient.reason.trim().length > 0
                      ? currentPatient.reason
                      : "Not provided"}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {currentPatient.consultationId && (
                    <Link
                      href={`/doctor/consultations/${currentPatient.consultationId}`}
                      className="inline-flex h-12 items-center justify-center rounded-md bg-[var(--color-brand,#0369a1)] px-5 text-sm font-semibold text-white hover:bg-[var(--color-brand-hover,#075985)]"
                    >
                      Open consultation
                    </Link>
                  )}
                  <button
                    type="button"
                    disabled={busy}
                    onClick={() =>
                      void runAction(
                        () =>
                          api.post<QueueActionResult>(
                            `/doctor/appointments/${currentPatient.appointmentId}/complete`,
                          ),
                        currentPatient.appointmentId,
                      )
                    }
                    className="inline-flex h-12 items-center justify-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-5 text-sm font-semibold text-[var(--color-ink,#1e293b)] hover:bg-[var(--color-surface-sunken,#f1f5f9)] disabled:opacity-50"
                  >
                    Complete
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="rounded-b-lg border-t border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface-muted,#f8fafc)] px-4 py-3 text-xs text-[var(--color-ink-muted,#475569)] sm:px-5">
          {sessionType === "ONLINE"
            ? "Calls the next booked online patient by appointment number."
            : "Calls the next arrived patient by number. Patients who have not checked in at reception are skipped."}
        </div>
      </section>

      <PatientQueueTable
        rows={rows}
        loading={loading}
        error={loadError}
        busyAppointmentId={busyAppointmentId}
        sessionInProgress={isInProgress}
        hasActiveConsultation={Boolean(currentPatient)}
        onRetry={() => void refresh()}
        onStartAppointment={(appointmentId) =>
          void runAction(
            () => api.post<QueueActionResult>(`/doctor/appointments/${appointmentId}/start`),
            appointmentId,
          )
        }
        onCompleteAppointment={(appointmentId) =>
          void runAction(
            () => api.post<QueueActionResult>(`/doctor/appointments/${appointmentId}/complete`),
            appointmentId,
          )
        }
        onNoShowAppointment={(appointmentId) =>
          void runAction(
            () => api.post<QueueActionResult>(`/doctor/appointments/${appointmentId}/no-show`),
            appointmentId,
          )
        }
      />

      {confirmEndOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="end-session-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(15,23,42,0.5)] p-4 sm:items-center"
        >
          <div className="w-full max-w-md rounded-xl bg-[var(--color-surface,#ffffff)] p-6 shadow-lg">
            <h2
              id="end-session-title"
              className="text-xl font-semibold text-[var(--color-ink-strong,#0f172a)]"
            >
              End this session?
            </h2>
            <p className="mt-2 text-sm text-[var(--color-ink-muted,#475569)]">
              Any patients still waiting (booked or arrived) will be marked as no-show, and the
              session will be marked completed.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                disabled={busy}
                onClick={() => setConfirmEndOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-4 text-sm font-semibold text-[var(--color-ink,#1e293b)] hover:bg-[var(--color-surface-sunken,#f1f5f9)]"
              >
                Cancel
              </button>
              <button
                type="button"
                disabled={busy}
                onClick={() => {
                  setConfirmEndOpen(false);
                  void runAction(() =>
                    api.post<QueueActionResult>(`/doctor/sessions/${sessionId}/end`),
                  );
                }}
                className="inline-flex h-10 items-center justify-center rounded-md bg-[var(--color-danger,#be123c)] px-4 text-sm font-semibold text-white hover:bg-[var(--color-danger-hover,#9f1239)] disabled:opacity-50"
              >
                End session
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
