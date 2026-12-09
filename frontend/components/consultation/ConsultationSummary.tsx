"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";

import type { ConsultationDetail } from "@/components/consultation/ConsultationRoom";
import { ApiError, api } from "@/lib/api";

function formatDateTimeRange(
  dateIso: string,
  startedIso: string,
  endedIso: string | null,
): string {
  const start = new Date(startedIso);
  const end = endedIso ? new Date(endedIso) : null;
  const datePart = new Intl.DateTimeFormat("en-LK", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Asia/Colombo",
  }).format(new Date(`${dateIso}T00:00:00+05:30`));

  const timeFmt = new Intl.DateTimeFormat("en-LK", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  });
  const startPart = Number.isNaN(start.getTime()) ? "" : timeFmt.format(start);
  const endPart = end && !Number.isNaN(end.getTime()) ? timeFmt.format(end) : "";

  if (startPart && endPart) return `${datePart}, ${startPart} – ${endPart}`;
  if (startPart) return `${datePart}, ${startPart}`;
  return datePart;
}

/**
 * Printable patient consultation summary (A4 print layout, plain-text clinical notes).
 */
export function ConsultationSummary({ consultationId }: { consultationId: number }) {
  const [detail, setDetail] = useState<ConsultationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setAccessDenied(false);
    setLoading(true);
    try {
      setDetail(await api.get<ConsultationDetail>(`/consultations/${consultationId}`));
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setAccessDenied(true);
      } else {
        setError("Could not load your consultation summary.");
      }
    } finally {
      setLoading(false);
    }
  }, [consultationId]);

  useEffect(() => {
    let active = true;
    api
      .get<ConsultationDetail>(`/consultations/${consultationId}`)
      .then((data) => {
        if (!active) return;
        setDetail(data);
        setError(null);
        setAccessDenied(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 403) {
          setAccessDenied(true);
        } else {
          setError("Could not load your consultation summary.");
        }
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [consultationId]);

  if (accessDenied) {
    return (
      <div
        role="alert"
        className="rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] p-8 text-center shadow-sm"
      >
        <h1 className="text-xl font-semibold text-[var(--color-ink-strong,#0f172a)]">
          You do not have access to this consultation
        </h1>
        <p className="mt-2 text-sm text-[var(--color-ink-muted,#475569)]">
          Consultation summaries are private to the patient and treating doctor.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] p-6 text-sm text-[var(--color-ink-muted,#475569)]">
        Loading consultation summary…
      </div>
    );
  }

  if (error || !detail) {
    return (
      <div
        role="alert"
        className="flex flex-wrap items-center justify-between gap-3 rounded-lg bg-[var(--color-danger-soft,#ffe4e6)] px-4 py-3 text-sm text-[var(--color-danger,#be123c)]"
      >
        <span>{error ?? "Consultation not found."}</span>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-8 items-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-3 text-xs font-semibold text-[var(--color-ink,#1e293b)]"
        >
          Try again
        </button>
      </div>
    );
  }

  if (detail.status !== "ENDED") {
    return (
      <div className="space-y-4">
        <nav aria-label="Breadcrumb" className="text-sm text-[var(--color-ink-muted,#475569)]">
          <Link
            href="/patient/appointments"
            className="font-medium text-[var(--color-brand,#0369a1)] hover:underline"
          >
            My appointments
          </Link>
          <span className="mx-2" aria-hidden="true">›</span>
          <span>Consultation summary</span>
        </nav>

        <div className="rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] p-8 text-center shadow-sm">
          <h1 className="text-xl font-semibold text-[var(--color-ink-strong,#0f172a)]">
            Summary will be available after the consultation
          </h1>
          <p className="mt-2 text-sm text-[var(--color-ink-muted,#475569)]">
            Once {detail.doctorName} finishes your consultation, your diagnosis, advice, and
            prescription will appear here.
          </p>
          {detail.sessionType === "ONLINE" && (
            <Link
              href={`/patient/consultations/${detail.id}`}
              className="mt-5 inline-flex h-10 items-center justify-center rounded-md bg-[var(--color-brand,#0369a1)] px-4 text-sm font-semibold text-white hover:bg-[var(--color-brand-hover,#075985)]"
            >
              Return to consultation chat
            </Link>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <style>{`
        @media print {
          @page { size: A4; margin: 16mm; }
          aside, nav, .mc-no-print { display: none !important; }
          body { background: #ffffff !important; color: #000000 !important; }
        }
      `}</style>

      <nav
        aria-label="Breadcrumb"
        className="mc-no-print text-sm text-[var(--color-ink-muted,#475569)] print:hidden"
      >
        <Link
          href="/patient/appointments"
          className="font-medium text-[var(--color-brand,#0369a1)] hover:underline"
        >
          My appointments
        </Link>
        <span className="mx-2" aria-hidden="true">›</span>
        <span>Consultation summary</span>
      </nav>

      <article className="overflow-hidden rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] shadow-sm print:border-black print:shadow-none">
        <div className="border-b border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface-inverse,#0f172a)] px-6 py-5 text-[var(--color-ink-inverse,#ffffff)] print:border-black print:bg-white print:text-black">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider opacity-80 print:opacity-100">
                MediChannel · Consultation Summary
              </p>
              <h1 className="mt-1 text-2xl font-semibold">Lanka Care Hospital, Colombo</h1>
            </div>
            <span className="inline-flex h-6 items-center rounded-full bg-[var(--color-success-soft,#d1fae5)] px-2.5 text-xs font-semibold text-[var(--color-success,#047857)] print:border print:border-black print:bg-white print:text-black">
              Completed
            </span>
          </div>
        </div>

        <dl className="grid gap-4 border-b border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface-muted,#f8fafc)] px-6 py-4 text-sm sm:grid-cols-2 print:border-black print:bg-white print:text-black">
          <div>
            <dt className="text-xs font-medium text-[var(--color-ink-muted,#475569)] print:text-black">
              Patient
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--color-ink-strong,#0f172a)] print:text-black">
              {detail.patientName}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--color-ink-muted,#475569)] print:text-black">
              Doctor
            </dt>
            <dd className="mt-0.5 font-semibold text-[var(--color-ink-strong,#0f172a)] print:text-black">
              {detail.doctorName} · {detail.specialisationName}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--color-ink-muted,#475569)] print:text-black">
              Date &amp; time
            </dt>
            <dd className="mt-0.5 text-[var(--color-ink,#1e293b)] print:text-black">
              {formatDateTimeRange(detail.sessionDate, detail.startedAt, detail.endedAt)}
            </dd>
          </div>
          <div>
            <dt className="text-xs font-medium text-[var(--color-ink-muted,#475569)] print:text-black">
              Booking reference
            </dt>
            <dd className="mt-0.5 font-mono text-sm font-medium tracking-wider text-[var(--color-ink-strong,#0f172a)] print:text-black">
              {detail.bookingRef} (No. {detail.appointmentNumber})
            </dd>
          </div>
        </dl>

        <div className="divide-y divide-[var(--color-line,#e2e8f0)] px-6 py-2 print:divide-black">
          <section className="py-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted,#475569)] print:text-black">
              Diagnosis
            </h2>
            <p className="mt-1.5 text-base whitespace-pre-wrap text-[var(--color-ink,#1e293b)] print:text-black">
              {detail.diagnosis && detail.diagnosis.trim().length > 0
                ? detail.diagnosis
                : "No diagnosis recorded."}
            </p>
          </section>

          <section className="py-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted,#475569)] print:text-black">
              Advice
            </h2>
            <p className="mt-1.5 text-base whitespace-pre-wrap text-[var(--color-ink,#1e293b)] print:text-black">
              {detail.advice && detail.advice.trim().length > 0
                ? detail.advice
                : "No additional advice recorded."}
            </p>
          </section>

          <section className="py-4">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-[var(--color-ink-muted,#475569)] print:text-black">
              Prescription
            </h2>
            <p className="mt-1.5 text-base whitespace-pre-wrap text-[var(--color-ink,#1e293b)] print:text-black">
              {detail.prescription && detail.prescription.trim().length > 0
                ? detail.prescription
                : "No prescription recorded."}
            </p>
          </section>
        </div>
      </article>

      <div className="mc-no-print rounded-lg bg-[var(--color-brand-subtle,#f0f9ff)] px-4 py-3 text-sm text-[var(--color-brand-strong,#0c4a6e)] ring-1 ring-inset ring-[var(--color-brand-soft,#e0f2fe)] print:hidden">
        This summary is visible only to you and your doctor. The chat is now read-only.
      </div>

      <div className="mc-no-print flex flex-wrap items-center gap-3 print:hidden">
        <button
          type="button"
          onClick={() => window.print()}
          className="inline-flex h-10 items-center justify-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-4 text-sm font-semibold text-[var(--color-ink,#1e293b)] hover:bg-[var(--color-surface-sunken,#f1f5f9)]"
        >
          Print summary
        </button>

        {detail.sessionType === "ONLINE" && (
          <Link
            href={`/patient/consultations/${detail.id}`}
            className="inline-flex h-10 items-center justify-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-4 text-sm font-semibold text-[var(--color-ink,#1e293b)] hover:bg-[var(--color-surface-sunken,#f1f5f9)]"
          >
            View chat
          </Link>
        )}

        <Link
          href={`/patient/appointments/${detail.appointmentId}/feedback`}
          className="inline-flex h-10 items-center justify-center rounded-md bg-[var(--color-brand,#0369a1)] px-4 text-sm font-semibold text-white hover:bg-[var(--color-brand-hover,#075985)]"
        >
          Give feedback
        </Link>
      </div>
    </div>
  );
}
