"use client";

import { useEffect, useState } from "react";
import { api } from "@/lib/api";

export const dynamic = "force-dynamic";

type SessionStatus = "SCHEDULED" | "OPEN" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

type DoctorSession = {
  id: number;
  date: string;
  startTime: string;
  endTime: string;
  type: "PHYSICAL" | "ONLINE";
  roomName: string | null;
  status: SessionStatus;
  booked: number;
  arrived: number;
  completed: number;
  nowServing: number;
};

type FetchResult = {
  key: string;
  sessions?: DoctorSession[];
  error?: string;
};

function colomboDate(offsetDays = 0): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const value = (type: string) => parts.find((part) => part.type === type)?.value ?? "";
  const base = new Date(Date.UTC(
    Number(value("year")),
    Number(value("month")) - 1,
    Number(value("day")) + offsetDays,
    12,
  ));
  const target = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(base);
  const targetPart = (type: string) => target.find((part) => part.type === type)?.value ?? "";
  return `${targetPart("year")}-${targetPart("month")}-${targetPart("day")}`;
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00+05:30`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-LK", {
    dateStyle: "medium",
    timeZone: "Asia/Colombo",
  }).format(date);
}

function formatTime(value: string): string {
  const time = value.length === 5 ? `${value}:00` : value;
  const date = new Date(`2020-01-01T${time}+05:30`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  }).format(date);
}

const statusClasses: Record<SessionStatus, string> = {
  SCHEDULED: "bg-slate-100 text-slate-800",
  OPEN: "bg-emerald-100 text-emerald-900",
  IN_PROGRESS: "bg-blue-100 text-blue-900",
  COMPLETED: "bg-slate-100 text-slate-700",
  CANCELLED: "bg-red-100 text-red-900",
};

function statusLabel(status: SessionStatus): string {
  return status.split("_").map((part) => part.charAt(0) + part.slice(1).toLowerCase()).join(" ");
}

function errorMessage(error: unknown): string {
  return error instanceof Error ? error.message : "The schedule could not be loaded.";
}

/** Shows the signed-in doctor's sessions and appointment counts. */
export default function DoctorSchedulePage() {
  const [from, setFrom] = useState(colomboDate());
  const [to, setTo] = useState(colomboDate(14));
  const [retry, setRetry] = useState(0);
  const requestKey = `${from}|${to}|${retry}`;
  const [result, setResult] = useState<FetchResult>({ key: "" });
  const invalidRange = from > to;

  useEffect(() => {
    if (invalidRange) return;
    let active = true;
    const params = new URLSearchParams({ from, to });
    api.get<DoctorSession[]>(`/doctor/sessions?${params.toString()}`)
      .then((sessions) => {
        if (active) setResult({ key: requestKey, sessions });
      })
      .catch((error: unknown) => {
        if (active) setResult({ key: requestKey, error: errorMessage(error) });
      });
    return () => { active = false; };
  }, [from, to, invalidRange, requestKey]);

  const loading = !invalidRange && result.key !== requestKey;
  const sessions = result.key === requestKey ? result.sessions ?? [] : [];
  const error = result.key === requestKey ? result.error : undefined;

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">Doctor</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">My schedule</h1>
        <p className="mt-2 text-slate-600">Review your sessions and appointment progress.</p>
      </header>

      <section aria-label="Schedule date range" className="mb-6 grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2">
        <div>
          <label htmlFor="schedule-from" className="mb-1 block text-sm font-medium text-slate-800">From</label>
          <input id="schedule-from" type="date" value={from} onChange={(event) => setFrom(event.currentTarget.value)} className="min-h-11 w-full rounded-lg border border-slate-300 px-3" />
        </div>
        <div>
          <label htmlFor="schedule-to" className="mb-1 block text-sm font-medium text-slate-800">To</label>
          <input id="schedule-to" type="date" value={to} onChange={(event) => setTo(event.currentTarget.value)} className="min-h-11 w-full rounded-lg border border-slate-300 px-3" />
        </div>
      </section>

      {invalidRange ? (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-4 text-red-900">The start date must be on or before the end date.</p>
      ) : loading ? (
        <p role="status" aria-live="polite" className="rounded-lg bg-slate-50 p-5 text-slate-600">Loading your schedule…</p>
      ) : error ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900">
          <p>{error}</p>
          <button type="button" onClick={() => setRetry((value) => value + 1)} className="mt-3 min-h-10 rounded-lg border border-red-300 px-4 font-semibold">Retry</button>
        </div>
      ) : sessions.length === 0 ? (
        <div className="rounded-xl border border-dashed border-slate-300 p-8 text-center text-slate-600">
          No sessions are scheduled in this date range.
        </div>
      ) : (
        <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
          <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
            <thead className="bg-slate-50 text-slate-700">
              <tr>
                {["Date", "Time", "Type", "Room / location", "Status", "Booked", "Arrived", "Completed", "Now serving"].map((heading) => (
                  <th key={heading} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">{heading}</th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {sessions.map((session) => (
                <tr key={session.id}>
                  <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">{formatDate(session.date)}</td>
                  <td className="whitespace-nowrap px-4 py-3">{formatTime(session.startTime)} – {formatTime(session.endTime)}</td>
                  <td className="px-4 py-3">{session.type === "ONLINE" ? "Online" : "Physical"}</td>
                  <td className="px-4 py-3">{session.type === "ONLINE" ? "Online" : session.roomName ?? "—"}</td>
                  <td className="px-4 py-3">
                    <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${statusClasses[session.status]}`}>
                      {statusLabel(session.status)}
                    </span>
                  </td>
                  <td className="px-4 py-3">{session.booked}</td>
                  <td className="px-4 py-3">{session.arrived}</td>
                  <td className="px-4 py-3">{session.completed}</td>
                  <td className="px-4 py-3">{session.nowServing}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </main>
  );
}
