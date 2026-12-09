"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import { ConnectionStatus } from "@/components/live/ConnectionStatus";
import { useSessionQueue } from "@/hooks/live/useSessionQueue";
import { api } from "@/lib/api";
import type { RealtimeSessionStatus } from "@/lib/types/realtime";

export type AppointmentStatusValue =
  | "BOOKED"
  | "ARRIVED"
  | "IN_CONSULTATION"
  | "COMPLETED"
  | "NO_SHOW"
  | "CANCELLED";

export type DoctorPatientRow = {
  appointmentId: number;
  appointmentNumber: number;
  patientName: string;
  sessionType: "PHYSICAL" | "ONLINE";
  status: AppointmentStatusValue;
  checkedIn: boolean;
  paymentStatus: "PENDING" | "PAID";
  reason: string | null;
  estimatedTime: string;
  consultationId: number | null;
};

export type PatientQueueTableProps = {
  rows: DoctorPatientRow[];
  loading: boolean;
  error: string | null;
  busyAppointmentId?: number | null;
  sessionInProgress?: boolean;
  hasActiveConsultation?: boolean;
  onRetry?: () => void;
  onStartAppointment?: (appointmentId: number) => void;
  onCompleteAppointment?: (appointmentId: number) => void;
  onNoShowAppointment?: (appointmentId: number) => void;
};

type FilterTab = "ALL" | "WAITING" | "DONE";

const APPOINTMENT_BADGE: Record<
  AppointmentStatusValue,
  { label: string; className: string }
> = {
  BOOKED: {
    label: "Booked",
    className: "bg-[var(--color-brand-soft,#e0f2fe)] text-[var(--color-brand-strong,#0c4a6e)]",
  },
  ARRIVED: {
    label: "Arrived",
    className: "bg-[var(--color-warning-soft,#fef3c7)] text-[var(--color-warning,#b45309)]",
  },
  IN_CONSULTATION: {
    label: "With doctor",
    className: "bg-[var(--color-brand,#0369a1)] text-white",
  },
  COMPLETED: {
    label: "Completed",
    className: "bg-[var(--color-success-soft,#d1fae5)] text-[var(--color-success,#047857)]",
  },
  NO_SHOW: {
    label: "No-show",
    className: "bg-[var(--color-surface-sunken,#f1f5f9)] text-[var(--color-ink-muted,#475569)]",
  },
  CANCELLED: {
    label: "Cancelled",
    className: "bg-[var(--color-danger-soft,#ffe4e6)] text-[var(--color-danger,#be123c)]",
  },
};

function formatEstTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return new Intl.DateTimeFormat("en-LK", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  }).format(date);
}

/**
 * Doctor session patient queue table with status filtering and optional per-row queue actions.
 * Visit reasons are rendered strictly as text and shown only in the doctor's view.
 */
export function PatientQueueTable({
  rows,
  loading,
  error,
  busyAppointmentId = null,
  sessionInProgress = false,
  hasActiveConsultation = false,
  onRetry,
  onStartAppointment,
  onCompleteAppointment,
  onNoShowAppointment,
}: PatientQueueTableProps) {
  const [tab, setTab] = useState<FilterTab>("ALL");

  const waitingRows = rows.filter(
    (r) => r.status === "BOOKED" || r.status === "ARRIVED" || r.status === "IN_CONSULTATION",
  );
  const doneRows = rows.filter(
    (r) => r.status === "COMPLETED" || r.status === "NO_SHOW" || r.status === "CANCELLED",
  );
  const visibleRows = tab === "WAITING" ? waitingRows : tab === "DONE" ? doneRows : rows;

  const showActions = Boolean(
    onStartAppointment || onCompleteAppointment || onNoShowAppointment,
  );

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-xl font-semibold text-[var(--color-ink-strong,#0f172a)]">
          Patients
        </h2>
        <div
          role="tablist"
          aria-label="Filter patients"
          className="flex gap-1 overflow-x-auto border-b border-[var(--color-line,#e2e8f0)]"
        >
          {(
            [
              { id: "ALL", label: `All (${rows.length})` },
              { id: "WAITING", label: `Waiting (${waitingRows.length})` },
              { id: "DONE", label: `Done (${doneRows.length})` },
            ] as const
          ).map((item) => {
            const selected = tab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setTab(item.id)}
                className={`relative h-10 px-3 text-sm whitespace-nowrap transition-colors ${
                  selected
                    ? "font-semibold text-[var(--color-brand,#0369a1)] after:absolute after:inset-x-2 after:-bottom-px after:h-0.5 after:rounded after:bg-[var(--color-brand,#0369a1)]"
                    : "font-medium text-[var(--color-ink-muted,#475569)] hover:text-[var(--color-ink,#1e293b)]"
                }`}
              >
                {item.label}
              </button>
            );
          })}
        </div>
      </div>

      {loading && (
        <div className="rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] p-6 text-sm text-[var(--color-ink-muted,#475569)]">
          Loading patient queue…
        </div>
      )}

      {!loading && error && (
        <div
          role="alert"
          className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--color-danger-soft,#ffe4e6)] px-4 py-3 text-sm text-[var(--color-danger,#be123c)]"
        >
          <span>{error}</span>
          {onRetry && (
            <button
              type="button"
              onClick={onRetry}
              className="inline-flex h-8 items-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-3 text-xs font-semibold text-[var(--color-ink,#1e293b)]"
            >
              Try again
            </button>
          )}
        </div>
      )}

      {!loading && !error && visibleRows.length === 0 && (
        <div className="rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] px-6 py-10 text-center">
          <p className="text-sm font-semibold text-[var(--color-ink-strong,#0f172a)]">
            No patients in this view
          </p>
          <p className="mt-1 text-xs text-[var(--color-ink-muted,#475569)]">
            Booked patients for this session will appear here in appointment number order.
          </p>
        </div>
      )}

      {!loading && !error && visibleRows.length > 0 && (
        <div className="overflow-x-auto rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] shadow-sm">
          <table className="w-full border-collapse text-left">
            <thead>
              <tr className="border-b border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface-muted,#f8fafc)] text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted,#475569)]">
                <th className="px-4 py-3 whitespace-nowrap">No.</th>
                <th className="px-4 py-3 whitespace-nowrap">Patient</th>
                <th className="px-4 py-3 whitespace-nowrap">Reason</th>
                <th className="px-4 py-3 whitespace-nowrap">Type</th>
                <th className="px-4 py-3 whitespace-nowrap">Check-in</th>
                <th className="px-4 py-3 whitespace-nowrap">Status</th>
                <th className="px-4 py-3 whitespace-nowrap">Payment</th>
                <th className="px-4 py-3 whitespace-nowrap">Est. time</th>
                {showActions && <th className="px-4 py-3 text-right whitespace-nowrap">Action</th>}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--color-line,#e2e8f0)] text-sm text-[var(--color-ink,#1e293b)]">
              {visibleRows.map((row) => {
                const badge = APPOINTMENT_BADGE[row.status];
                const isCurrent = row.status === "IN_CONSULTATION";
                const canStartRow =
                  sessionInProgress &&
                  !hasActiveConsultation &&
                  (row.sessionType === "ONLINE"
                    ? row.status === "BOOKED"
                    : row.status === "ARRIVED");
                const canMarkNoShow =
                  row.status === "BOOKED" || row.status === "ARRIVED";
                const busy = busyAppointmentId === row.appointmentId;

                return (
                  <tr
                    key={row.appointmentId}
                    className={
                      isCurrent
                        ? "bg-[var(--color-brand-subtle,#f0f9ff)]"
                        : "hover:bg-[var(--color-surface-muted,#f8fafc)]"
                    }
                  >
                    <td className="px-4 py-3 font-semibold tabular-nums text-[var(--color-ink-strong,#0f172a)] whitespace-nowrap">
                      {row.appointmentNumber}
                    </td>
                    <td className="px-4 py-3 font-medium text-[var(--color-ink-strong,#0f172a)] whitespace-nowrap">
                      {row.patientName}
                    </td>
                    <td className="max-w-xs px-4 py-3 text-[var(--color-ink-muted,#475569)]">
                      <span className="line-clamp-2">
                        {row.reason && row.reason.trim().length > 0 ? row.reason : "—"}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold ${
                          row.sessionType === "ONLINE"
                            ? "bg-[var(--color-accent-soft,#ede9fe)] text-[var(--color-accent,#6d28d9)]"
                            : "bg-[var(--color-surface-sunken,#f1f5f9)] text-[var(--color-ink-muted,#475569)]"
                        }`}
                      >
                        {row.sessionType === "ONLINE" ? "Online" : "In person"}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap text-[var(--color-ink-muted,#475569)]">
                      {row.sessionType === "ONLINE"
                        ? "Online"
                        : row.checkedIn
                          ? "Checked in"
                          : "Not yet"}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold ${badge.className}`}
                      >
                        {badge.label}
                      </span>
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span
                        className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold ${
                          row.paymentStatus === "PAID"
                            ? "bg-[var(--color-success-soft,#d1fae5)] text-[var(--color-success,#047857)]"
                            : "bg-[var(--color-warning-soft,#fef3c7)] text-[var(--color-warning,#b45309)]"
                        }`}
                      >
                        {row.paymentStatus === "PAID" ? "Paid" : "Pending"}
                      </span>
                    </td>
                    <td className="px-4 py-3 tabular-nums whitespace-nowrap text-[var(--color-ink-muted,#475569)]">
                      {formatEstTime(row.estimatedTime)}
                    </td>
                    {showActions && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <div className="inline-flex items-center justify-end gap-2">
                          {isCurrent && row.consultationId && (
                            <Link
                              href={`/doctor/consultations/${row.consultationId}`}
                              className="inline-flex h-8 items-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-3 text-xs font-semibold text-[var(--color-brand,#0369a1)] hover:bg-[var(--color-brand-subtle,#f0f9ff)]"
                            >
                              Open consultation
                            </Link>
                          )}
                          {isCurrent && onCompleteAppointment && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onCompleteAppointment(row.appointmentId)}
                              className="inline-flex h-8 items-center rounded-md bg-[var(--color-brand,#0369a1)] px-3 text-xs font-semibold text-white hover:bg-[var(--color-brand-hover,#075985)] disabled:opacity-50"
                            >
                              Complete
                            </button>
                          )}
                          {canStartRow && onStartAppointment && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onStartAppointment(row.appointmentId)}
                              className="inline-flex h-8 items-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-3 text-xs font-semibold text-[var(--color-ink,#1e293b)] hover:bg-[var(--color-surface-sunken,#f1f5f9)] disabled:opacity-50"
                            >
                              Start
                            </button>
                          )}
                          {canMarkNoShow && onNoShowAppointment && (
                            <button
                              type="button"
                              disabled={busy}
                              onClick={() => onNoShowAppointment(row.appointmentId)}
                              className="inline-flex h-8 items-center rounded-md px-2.5 text-xs font-semibold text-[var(--color-ink-muted,#475569)] hover:bg-[var(--color-surface-sunken,#f1f5f9)] disabled:opacity-50"
                            >
                              No-show
                            </button>
                          )}
                        </div>
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}

export type DoctorSessionMeta = {
  id: number;
  sessionDate: string;
  startTime: string;
  endTime: string;
  sessionType: "PHYSICAL" | "ONLINE";
  roomName?: string | null;
  status: RealtimeSessionStatus;
  maxPatients: number;
  minutesPerPatient?: number;
  delayMinutes?: number;
  nowServing?: number;
  nowServingNumber?: number;
};

async function fetchSessionAndPatients(sessionId: number): Promise<{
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
 * Self-contained doctor session patient list view that reloads automatically whenever
 * useSessionQueue reports a live queue or status change (RT-01).
 */
export function DoctorSessionPatientsView({ sessionId }: { sessionId: number }) {
  const [session, setSession] = useState<DoctorSessionMeta | null>(null);
  const [rows, setRows] = useState<DoctorPatientRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const liveQueue = useSessionQueue(sessionId, {
    nowServing: session?.nowServing ?? session?.nowServingNumber ?? 0,
    status: session?.status ?? "OPEN",
    delayMinutes: session?.delayMinutes ?? 0,
  });

  const reload = useCallback(async () => {
    setError(null);
    try {
      const result = await fetchSessionAndPatients(sessionId);
      setSession(result.session);
      setRows(result.patients);
    } catch {
      setError("Could not load patients for this session.");
    } finally {
      setLoading(false);
    }
  }, [sessionId]);

  useEffect(() => {
    let active = true;
    fetchSessionAndPatients(sessionId)
      .then((result) => {
        if (!active) return;
        setSession(result.session);
        setRows(result.patients);
        setError(null);
      })
      .catch(() => {
        if (!active) return;
        setError("Could not load patients for this session.");
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [sessionId, liveQueue.nowServing, liveQueue.status, liveQueue.delayMinutes, liveQueue.updatedAt]);

  return (
    <div className="space-y-6">
      <nav aria-label="Breadcrumb" className="text-sm text-[var(--color-ink-muted,#475569)]">
        <Link href="/doctor" className="font-medium text-[var(--color-brand,#0369a1)] hover:underline">
          My sessions
        </Link>
        <span className="mx-2" aria-hidden="true">›</span>
        <span>Session #{sessionId}</span>
      </nav>

      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-semibold text-[var(--color-ink-strong,#0f172a)]">
            {session?.roomName
              ? `Session · ${session.roomName}`
              : session?.sessionType === "ONLINE"
                ? "Online session"
                : `Session #${sessionId}`}
          </h1>
          {session && (
            <p className="mt-1 text-sm text-[var(--color-ink-muted,#475569)]">
              {session.sessionDate} · {session.startTime} – {session.endTime}
              {liveQueue.delayMinutes > 0 ? ` · Running ${liveQueue.delayMinutes} min late` : ""}
            </p>
          )}
        </div>
        <ConnectionStatus status={liveQueue.connection} />
      </header>

      <PatientQueueTable
        rows={rows}
        loading={loading}
        error={error}
        onRetry={() => void reload()}
      />
    </div>
  );
}
