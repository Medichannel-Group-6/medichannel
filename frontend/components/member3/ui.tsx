"use client";

import Link from "next/link";
import { useState } from "react";

import type { Appointment } from "@/lib/types/appointment";

export function PageShell({
  title,
  description,
  children,
  action,
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  action?: React.ReactNode;
}) {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
      <div className="mb-8 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold tracking-tight text-slate-900">{title}</h1>
          {description ? <p className="mt-2 text-slate-600">{description}</p> : null}
        </div>
        {action}
      </div>
      {children}
    </main>
  );
}

export function Notice({
  children,
  tone = "info",
}: {
  children: React.ReactNode;
  tone?: "info" | "error" | "success";
}) {
  const styles = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    error: "border-rose-200 bg-rose-50 text-rose-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
  };
  return <div role={tone === "error" ? "alert" : "status"} className={`rounded-xl border p-4 ${styles[tone]}`}>{children}</div>;
}

export function EmptyState({ children }: { children: React.ReactNode }) {
  return <div className="rounded-2xl border border-dashed border-slate-300 bg-white p-8 text-center text-slate-600">{children}</div>;
}

export function Field({
  label,
  error,
  children,
}: {
  label: string;
  error?: string;
  children: React.ReactNode;
}) {
  return (
    <label className="block space-y-1.5 text-sm font-medium text-slate-700">
      <span>{label}</span>
      {children}
      {error ? <span className="block text-xs font-normal text-rose-700">{error}</span> : null}
    </label>
  );
}

export const inputClass =
  "w-full rounded-lg border border-slate-300 bg-white px-3 py-2.5 text-slate-900 shadow-sm outline-none focus:border-teal-600 focus:ring-2 focus:ring-teal-100";

export function StarRating({
  value,
  onChange,
  label = "Rating",
  readOnly = false,
}: {
  value: number;
  onChange?: (rating: number) => void;
  label?: string;
  readOnly?: boolean;
}) {
  const [hovered, setHovered] = useState(0);
  const active = hovered || value;
  return (
    <div role="group" aria-label={label} className="inline-flex items-center gap-1">
      {Array.from({ length: 5 }, (_, index) => {
        const rating = index + 1;
        const content = (
          <span aria-hidden="true" className={rating <= active ? "text-amber-500" : "text-slate-300"}>
            ★
          </span>
        );
        return readOnly ? (
          <span key={rating}>{content}</span>
        ) : (
          <button
            key={rating}
            type="button"
            className="rounded p-1 text-2xl leading-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            aria-label={`${rating} ${rating === 1 ? "star" : "stars"}`}
            aria-pressed={value === rating}
            onMouseEnter={() => setHovered(rating)}
            onMouseLeave={() => setHovered(0)}
            onFocus={() => setHovered(rating)}
            onBlur={() => setHovered(0)}
            onClick={() => onChange?.(rating)}
          >
            {content}
          </button>
        );
      })}
      <span className="sr-only" aria-live="polite">
        {value ? `${value} out of 5 stars selected` : "No rating selected"}
      </span>
    </div>
  );
}

export function AppointmentCard({ appointment }: { appointment: Appointment }) {
  const doctorName = appointment.doctor?.fullName ?? appointment.session.doctor.fullName;
  const date = new Date(`${appointment.session.sessionDate}T${appointment.session.startTime}`);
  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="font-semibold text-slate-900">{doctorName}</h2>
          <p className="text-sm text-slate-600">{appointment.session.doctor.specialisation}</p>
        </div>
        <span className="rounded-full bg-teal-50 px-3 py-1 text-xs font-semibold text-teal-800">{appointment.status.replaceAll("_", " ")}</span>
      </div>
      <dl className="mt-4 grid gap-2 text-sm sm:grid-cols-2">
        <div><dt className="inline text-slate-500">Date: </dt><dd className="inline">{date.toLocaleDateString()}</dd></div>
        <div><dt className="inline text-slate-500">Time: </dt><dd className="inline">{appointment.session.startTime}</dd></div>
        <div><dt className="inline text-slate-500">Queue number: </dt><dd className="inline">{appointment.appointmentNumber}</dd></div>
        <div><dt className="inline text-slate-500">Reference: </dt><dd className="inline">{appointment.bookingRef}</dd></div>
      </dl>
      <Link href={`/patient/appointments/${appointment.id}`} className="mt-4 inline-flex font-medium text-teal-800 underline underline-offset-4">
        View appointment
      </Link>
    </article>
  );
}

export function QueuePosition({
  appointmentNumber,
  nowServingNumber,
  patientsBefore,
  estimatedTime,
}: {
  appointmentNumber: number;
  nowServingNumber?: number;
  patientsBefore?: number;
  estimatedTime?: string;
}) {
  const ahead = Math.max(0, patientsBefore ?? appointmentNumber - (nowServingNumber ?? 1));
  return (
    <section aria-label="Queue position" className="rounded-2xl border border-teal-200 bg-teal-50 p-5">
      <h2 className="font-semibold text-teal-950">Your queue position</h2>
      <p className="mt-2 text-3xl font-bold text-teal-900">#{appointmentNumber}</p>
      <p className="mt-1 text-sm text-teal-900">{ahead} {ahead === 1 ? "patient" : "patients"} ahead</p>
      {estimatedTime ? <p className="mt-2 text-sm text-teal-900">Estimated time: {new Date(estimatedTime).toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}</p> : null}
    </section>
  );
}

export function LoadingState() {
  return <p role="status" className="rounded-xl bg-slate-100 p-5 text-slate-600">Loading…</p>;
}

export function ErrorState({ message, retry }: { message: string; retry?: () => void }) {
  return (
    <Notice tone="error">
      <p>{message}</p>
      {retry ? <button type="button" onClick={retry} className="mt-2 font-semibold underline">Try again</button> : null}
    </Notice>
  );
}
