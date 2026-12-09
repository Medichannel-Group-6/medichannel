"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import {
  ConsultationRoom,
  type ConsultationDetail,
} from "@/components/consultation/ConsultationRoom";
import { ApiError, api } from "@/lib/api";

const MAX_NOTE_LENGTH = 2_000;

export type ConsultationNotesFormProps = {
  consultation: ConsultationDetail;
  onUpdated: (updated: ConsultationDetail) => void;
};

function formatSavedTime(date: Date): string {
  return new Intl.DateTimeFormat("en-LK", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  }).format(date);
}

/**
 * Doctor consultation notes form with 2000-character counters, unsaved-changes beforeunload guard,
 * save indicator, and confirmation dialog to end the consultation.
 */
export function ConsultationNotesForm({ consultation, onUpdated }: ConsultationNotesFormProps) {
  const router = useRouter();
  const [diagnosis, setDiagnosis] = useState(consultation.diagnosis ?? "");
  const [advice, setAdvice] = useState(consultation.advice ?? "");
  const [prescription, setPrescription] = useState(consultation.prescription ?? "");
  const [dirty, setDirty] = useState(false);
  const [saving, setSaving] = useState(false);
  const [ending, setEnding] = useState(false);
  const [savedLabel, setSavedLabel] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [confirmEndOpen, setConfirmEndOpen] = useState(false);

  const readOnly = consultation.status === "ENDED";

  useEffect(() => {
    if (!dirty || readOnly) return;
    function handleBeforeUnload(event: BeforeUnloadEvent) {
      event.preventDefault();
    }
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [dirty, readOnly]);

  const overLimit =
    diagnosis.length > MAX_NOTE_LENGTH ||
    advice.length > MAX_NOTE_LENGTH ||
    prescription.length > MAX_NOTE_LENGTH;

  async function saveNotes(): Promise<boolean> {
    if (readOnly || overLimit) return false;
    setSaving(true);
    setError(null);
    setFieldErrors({});
    try {
      const updated = await api.put<ConsultationDetail>(
        `/doctor/consultations/${consultation.id}/notes`,
        { diagnosis, advice, prescription },
      );
      onUpdated(updated);
      setDirty(false);
      setSavedLabel(`Saved ${formatSavedTime(new Date())}`);
      return true;
    } catch (err) {
      if (err instanceof ApiError) {
        setError(err.message);
        setFieldErrors(err.fieldErrorMap());
      } else {
        setError("Could not save notes. Please try again.");
      }
      return false;
    } finally {
      setSaving(false);
    }
  }

  async function handleConfirmEnd() {
    setConfirmEndOpen(false);
    setEnding(true);
    setError(null);
    try {
      if (dirty && !overLimit) {
        const ok = await saveNotes();
        if (!ok) {
          setEnding(false);
          return;
        }
      }
      await api.post(`/doctor/consultations/${consultation.id}/end`);
      setDirty(false);
      router.push(`/doctor/sessions/${consultation.sessionId}`);
    } catch (err) {
      setError(err instanceof ApiError ? err.message : "Could not end this consultation.");
      setEnding(false);
    }
  }

  return (
    <section
      aria-label="Consultation notes"
      className="flex flex-col rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] shadow-sm"
    >
      <div className="flex items-center justify-between gap-2 border-b border-[var(--color-line,#e2e8f0)] px-4 py-3 sm:px-5">
        <h2 className="text-base font-semibold text-[var(--color-ink-strong,#0f172a)]">
          Notes for the patient
        </h2>
        <span className="text-xs font-medium text-[var(--color-ink-muted,#475569)]" aria-live="polite">
          {readOnly ? "Read-only (ended)" : dirty ? "Unsaved changes" : (savedLabel ?? "")}
        </span>
      </div>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          void saveNotes();
        }}
        className="flex flex-1 flex-col gap-4 p-4 sm:p-5"
      >
        {error && (
          <div
            role="alert"
            className="rounded-lg bg-[var(--color-danger-soft,#ffe4e6)] px-4 py-3 text-sm text-[var(--color-danger,#be123c)]"
          >
            {error}
          </div>
        )}

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="notes-diagnosis"
              className="text-sm font-medium text-[var(--color-ink-strong,#0f172a)]"
            >
              Diagnosis summary
            </label>
            <span
              className={`text-xs tabular-nums ${
                diagnosis.length > MAX_NOTE_LENGTH
                  ? "font-semibold text-[var(--color-danger,#be123c)]"
                  : "text-[var(--color-ink-subtle,#64748b)]"
              }`}
            >
              {diagnosis.length} / {MAX_NOTE_LENGTH}
            </span>
          </div>
          <textarea
            id="notes-diagnosis"
            rows={3}
            disabled={readOnly || ending}
            value={diagnosis}
            onChange={(e) => {
              setDiagnosis(e.target.value);
              setDirty(true);
            }}
            aria-invalid={Boolean(fieldErrors.diagnosis) || diagnosis.length > MAX_NOTE_LENGTH}
            placeholder="Primary clinical findings and diagnosis"
            className="mt-1.5 block min-h-24 w-full resize-y rounded-md border border-[var(--color-line-input,#64748b)] bg-[var(--color-surface,#ffffff)] px-3 py-2 text-base text-[var(--color-ink,#1e293b)] placeholder:text-[var(--color-ink-subtle,#64748b)] focus:border-[var(--color-brand,#0369a1)] focus:outline-2 focus:outline-offset-1 focus:outline-[var(--color-brand,#0369a1)] disabled:bg-[var(--color-surface-muted,#f8fafc)] disabled:text-[var(--color-ink-muted,#475569)]"
          />
          {fieldErrors.diagnosis && (
            <p className="mt-1 text-xs text-[var(--color-danger,#be123c)]">{fieldErrors.diagnosis}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="notes-advice"
              className="text-sm font-medium text-[var(--color-ink-strong,#0f172a)]"
            >
              Advice
            </label>
            <span
              className={`text-xs tabular-nums ${
                advice.length > MAX_NOTE_LENGTH
                  ? "font-semibold text-[var(--color-danger,#be123c)]"
                  : "text-[var(--color-ink-subtle,#64748b)]"
              }`}
            >
              {advice.length} / {MAX_NOTE_LENGTH}
            </span>
          </div>
          <textarea
            id="notes-advice"
            rows={3}
            disabled={readOnly || ending}
            value={advice}
            onChange={(e) => {
              setAdvice(e.target.value);
              setDirty(true);
            }}
            aria-invalid={Boolean(fieldErrors.advice) || advice.length > MAX_NOTE_LENGTH}
            placeholder="Care instructions, warning signs, and follow-up guidance"
            className="mt-1.5 block min-h-24 w-full resize-y rounded-md border border-[var(--color-line-input,#64748b)] bg-[var(--color-surface,#ffffff)] px-3 py-2 text-base text-[var(--color-ink,#1e293b)] placeholder:text-[var(--color-ink-subtle,#64748b)] focus:border-[var(--color-brand,#0369a1)] focus:outline-2 focus:outline-offset-1 focus:outline-[var(--color-brand,#0369a1)] disabled:bg-[var(--color-surface-muted,#f8fafc)] disabled:text-[var(--color-ink-muted,#475569)]"
          />
          {fieldErrors.advice && (
            <p className="mt-1 text-xs text-[var(--color-danger,#be123c)]">{fieldErrors.advice}</p>
          )}
        </div>

        <div>
          <div className="flex items-center justify-between">
            <label
              htmlFor="notes-prescription"
              className="text-sm font-medium text-[var(--color-ink-strong,#0f172a)]"
            >
              Prescription
            </label>
            <span
              className={`text-xs tabular-nums ${
                prescription.length > MAX_NOTE_LENGTH
                  ? "font-semibold text-[var(--color-danger,#be123c)]"
                  : "text-[var(--color-ink-subtle,#64748b)]"
              }`}
            >
              {prescription.length} / {MAX_NOTE_LENGTH}
            </span>
          </div>
          <textarea
            id="notes-prescription"
            rows={4}
            disabled={readOnly || ending}
            value={prescription}
            onChange={(e) => {
              setPrescription(e.target.value);
              setDirty(true);
            }}
            aria-invalid={Boolean(fieldErrors.prescription) || prescription.length > MAX_NOTE_LENGTH}
            placeholder="Medicine name, dosage, frequency, and duration"
            className="mt-1.5 block min-h-24 w-full resize-y rounded-md border border-[var(--color-line-input,#64748b)] bg-[var(--color-surface,#ffffff)] px-3 py-2 text-base text-[var(--color-ink,#1e293b)] placeholder:text-[var(--color-ink-subtle,#64748b)] focus:border-[var(--color-brand,#0369a1)] focus:outline-2 focus:outline-offset-1 focus:outline-[var(--color-brand,#0369a1)] disabled:bg-[var(--color-surface-muted,#f8fafc)] disabled:text-[var(--color-ink-muted,#475569)]"
          />
          {fieldErrors.prescription && (
            <p className="mt-1 text-xs text-[var(--color-danger,#be123c)]">
              {fieldErrors.prescription}
            </p>
          )}
        </div>

        {!readOnly && (
          <div className="flex justify-end">
            <button
              type="submit"
              disabled={saving || ending || overLimit}
              className="inline-flex h-10 items-center justify-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-4 text-sm font-semibold text-[var(--color-ink,#1e293b)] hover:bg-[var(--color-surface-sunken,#f1f5f9)] disabled:opacity-50"
            >
              {saving ? "Saving…" : "Save notes"}
            </button>
          </div>
        )}
      </form>

      {!readOnly && (
        <div className="flex flex-col gap-2 rounded-b-lg border-t border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface-muted,#f8fafc)] px-4 py-4 sm:px-5">
          <button
            type="button"
            disabled={ending || saving || overLimit}
            onClick={() => setConfirmEndOpen(true)}
            className="inline-flex h-12 w-full items-center justify-center rounded-md bg-[var(--color-danger,#be123c)] px-6 text-base font-semibold text-white hover:bg-[var(--color-danger-hover,#9f1239)] disabled:opacity-50"
          >
            {ending ? "Ending consultation…" : "End consultation"}
          </button>
          <p className="text-center text-xs text-[var(--color-ink-muted,#475569)]">
            Ending closes the chat and marks appointment {consultation.appointmentNumber} as completed.
          </p>
        </div>
      )}

      {confirmEndOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="end-consultation-title"
          className="fixed inset-0 z-50 flex items-end justify-center bg-[rgba(15,23,42,0.5)] p-4 sm:items-center"
        >
          <div className="w-full max-w-md rounded-xl bg-[var(--color-surface,#ffffff)] p-6 shadow-lg">
            <h2
              id="end-consultation-title"
              className="text-xl font-semibold text-[var(--color-ink-strong,#0f172a)]"
            >
              End this consultation?
            </h2>
            <p className="mt-2 text-sm text-[var(--color-ink-muted,#475569)]">
              The chat becomes read-only and the patient is marked COMPLETED.
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2">
              <button
                type="button"
                onClick={() => setConfirmEndOpen(false)}
                className="inline-flex h-10 items-center justify-center rounded-md border border-[var(--color-line-strong,#cbd5e1)] bg-[var(--color-surface,#ffffff)] px-4 text-sm font-semibold text-[var(--color-ink,#1e293b)] hover:bg-[var(--color-surface-sunken,#f1f5f9)]"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={() => void handleConfirmEnd()}
                className="inline-flex h-10 items-center justify-center rounded-md bg-[var(--color-danger,#be123c)] px-4 text-sm font-semibold text-white hover:bg-[var(--color-danger-hover,#9f1239)]"
              >
                End consultation
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}

/**
 * Full doctor consultation screen: two columns (chat | notes) for ONLINE appointments,
 * and notes-only full width for PHYSICAL appointments.
 */
export function DoctorConsultationWorkspace({ consultationId }: { consultationId: number }) {
  const [consultation, setConsultation] = useState<ConsultationDetail | null>(null);
  const [loading, setLoading] = useState(true);
  const [accessDenied, setAccessDenied] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setError(null);
    setAccessDenied(false);
    setLoading(true);
    try {
      setConsultation(await api.get<ConsultationDetail>(`/consultations/${consultationId}`));
    } catch (err) {
      if (err instanceof ApiError && err.status === 403) {
        setAccessDenied(true);
      } else {
        setError("Could not load consultation details.");
      }
    } finally {
      setLoading(false);
    }
  }, [consultationId]);

  useEffect(() => {
    let active = true;
    api
      .get<ConsultationDetail>(`/consultations/${consultationId}`)
      .then((detail) => {
        if (!active) return;
        setConsultation(detail);
        setError(null);
        setAccessDenied(false);
      })
      .catch((err) => {
        if (!active) return;
        if (err instanceof ApiError && err.status === 403) {
          setAccessDenied(true);
        } else {
          setError("Could not load consultation details.");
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
          Only the treating doctor and the patient can view this consultation.
        </p>
      </div>
    );
  }

  if (loading) {
    return (
      <div className="rounded-lg border border-[var(--color-line,#e2e8f0)] bg-[var(--color-surface,#ffffff)] p-6 text-sm text-[var(--color-ink-muted,#475569)]">
        Loading consultation…
      </div>
    );
  }

  if (error || !consultation) {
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

  const isOnline = consultation.sessionType === "ONLINE";

  return (
    <div className="space-y-5">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-2xl font-semibold text-[var(--color-ink-strong,#0f172a)]">
              {consultation.patientName}
            </h1>
            <span
              className={`inline-flex h-6 items-center rounded-full px-2.5 text-xs font-semibold ${
                isOnline
                  ? "bg-[var(--color-accent-soft,#ede9fe)] text-[var(--color-accent,#6d28d9)]"
                  : "bg-[var(--color-surface-sunken,#f1f5f9)] text-[var(--color-ink-muted,#475569)]"
              }`}
            >
              {isOnline ? "Online" : "In person"}
            </span>
          </div>
          <p className="mt-1 text-sm text-[var(--color-ink-muted,#475569)]">
            Appointment {consultation.appointmentNumber} · Ref{" "}
            <span className="font-mono font-medium tracking-wider">{consultation.bookingRef}</span>
          </p>
        </div>

        <Link
          href={`/doctor/sessions/${consultation.sessionId}`}
          className="inline-flex h-10 items-center justify-center rounded-md px-3 text-sm font-semibold text-[var(--color-brand,#0369a1)] hover:bg-[var(--color-brand-subtle,#f0f9ff)]"
        >
          Back to session
        </Link>
      </header>

      {consultation.reason && consultation.reason.trim().length > 0 && (
        <div className="rounded-lg bg-[var(--color-brand-subtle,#f0f9ff)] px-4 py-3 text-sm text-[var(--color-brand-strong,#0c4a6e)] ring-1 ring-inset ring-[var(--color-brand-soft,#e0f2fe)]">
          <span className="font-semibold">Reason for visit: </span>
          <span>{consultation.reason}</span>
        </div>
      )}

      {isOnline ? (
        <div className="grid gap-6 lg:grid-cols-2">
          <ConsultationRoom
            consultationId={consultation.id}
            viewerRole="DOCTOR"
            initialConsultation={consultation}
            embedded
            onStatusChange={(next) =>
              setConsultation((prev) => (prev ? { ...prev, status: next } : prev))
            }
          />
          <ConsultationNotesForm
            consultation={consultation}
            onUpdated={(updated) => setConsultation(updated)}
          />
        </div>
      ) : (
        <div className="max-w-2xl">
          <ConsultationNotesForm
            consultation={consultation}
            onUpdated={(updated) => setConsultation(updated)}
          />
        </div>
      )}
    </div>
  );
}
