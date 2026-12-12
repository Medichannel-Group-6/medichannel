"use client";

import { useCallback, useState } from "react";

import { ApiError, api } from "@/lib/api";
import type { PageResponse } from "@/lib/types/appointment";
import { getServerFieldErrors, paymentSchema, walkInPatientSchema, walkInSchema } from "@/lib/validators";
import type {
  Feedback,
  ReceptionEntry,
  SessionSummary,
} from "@/lib/types/appointment";
import {
  EmptyState,
  ErrorState,
  Field,
  inputClass,
  LoadingState,
  Notice,
  PageShell,
  StarRating,
} from "@/components/member3/ui";

type Props<T> = { initialData?: T; initialError?: string };
type DashboardData = {
  sessions?: {
    sessionId: number;
    doctorName: string;
    startTime: string;
    sessionType: string;
    status: string;
    nowServing: number;
    booked: number;
    arrived: number;
    completed: number;
  }[];
  totalAppointmentsToday: number;
  paidToday: number;
  revenueToday: number;
};
type ReportData = {
  summary: {
    from: string;
    to: string;
    physicalCount: number;
    onlineCount: number;
    noShowRate: number;
    revenue: number;
    topDoctors: { doctorId: number; name: string; appointments: number }[];
  };
  perDay: { date: string; total: number; physical: number; online: number }[];
};
type FeedbackData = Feedback[] | { feedback?: Feedback[] };

function messageOf(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

function useRemote<T>(path: string, initialData?: T, initialError?: string) {
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(!initialData && !initialError);
  const [error, setError] = useState(initialError ?? "");
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setData(await api.get<T>(path));
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, [path]);
  return { data, setData, loading, error, setError, refresh };
}

export function ManagerReception({ initialData, initialError }: Props<ReceptionEntry[]>) {
  const [data, setData] = useState(initialData ?? []);
  const [loading, setLoading] = useState(!initialData && !initialError);
  const [error, setError] = useState(initialError ?? "");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [actionMessage, setActionMessage] = useState("");
  const [date, setDate] = useState("");
  const [query, setQuery] = useState("");
  const [sessionId, setSessionId] = useState("");
  const [paymentMethods, setPaymentMethods] = useState<Record<number, "CASH" | "CARD">>({});
  const [paymentAmounts, setPaymentAmounts] = useState<Record<number, string>>({});

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const params = new URLSearchParams();
      if (date) params.set("date", date);
      if (query.trim()) params.set("q", query.trim());
      if (sessionId) params.set("sessionId", sessionId);
      const suffix = params.toString() ? `?${params.toString()}` : "";
      const page = await api.get<PageResponse<Omit<ReceptionEntry, "sessionTime"> & { startTime: string }>>(
        `/manager/reception/appointments${suffix}`,
      );
      setData(page.content.map((entry) => ({ ...entry, sessionTime: entry.startTime })));
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, [date, query, sessionId]);

  async function updateStatus(entry: ReceptionEntry) {
    setBusyId(entry.id);
    setError("");
    setActionMessage("");
    try {
      await api.post(`/manager/reception/appointments/${entry.id}/arrive`);
      setActionMessage(`Appointment #${entry.appointmentNumber} updated.`);
      await refresh();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusyId(null);
    }
  }

  async function recordPayment(event: React.FormEvent<HTMLFormElement>, entry: ReceptionEntry) {
    event.preventDefault();
    const parsed = paymentSchema.safeParse({
      method: paymentMethods[entry.id] ?? "CASH",
      amount: paymentAmounts[entry.id] ?? entry.fee,
    });
    if (!parsed.success) {
      setError(parsed.error.issues[0]?.message ?? "Enter a valid payment amount.");
      return;
    }
    setBusyId(entry.id);
    setError("");
    setActionMessage("");
    try {
      await api.post(`/manager/reception/appointments/${entry.id}/payment`, parsed.data);
      setActionMessage(`Payment recorded for appointment #${entry.appointmentNumber}.`);
      await refresh();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusyId(null);
    }
  }

  return (
    <PageShell title="Reception" description="Search appointments, record payments and update arrival status.">
      <form className="mb-6 grid gap-4 rounded-2xl border border-slate-200 bg-white p-5 md:grid-cols-4" onSubmit={(event) => { event.preventDefault(); void refresh(); }}>
        <Field label="Date"><input type="date" className={inputClass} value={date} onChange={(event) => setDate(event.target.value)} /></Field>
        <Field label="Booking reference or NIC"><input className={inputClass} value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Enter complete reference or NIC" /></Field>
        <Field label="Session ID"><input type="number" min="1" className={inputClass} value={sessionId} onChange={(event) => setSessionId(event.target.value)} placeholder="Any session" /></Field>
        <div className="flex items-end gap-2"><button disabled={loading} className="rounded-lg bg-teal-700 px-4 py-2.5 font-semibold text-white disabled:opacity-60">Search</button><button type="button" onClick={() => { setDate(""); setQuery(""); setSessionId(""); window.setTimeout(() => void refresh(), 0); }} className="rounded-lg border border-slate-300 px-4 py-2.5 font-medium">Reset</button></div>
      </form>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} retry={() => void refresh()} /> : null}
      {actionMessage ? <div className="mb-4"><Notice tone="success">{actionMessage}</Notice></div> : null}
      {!loading && !error && !data.length ? <EmptyState>No appointments match these reception filters.</EmptyState> : null}
      {data.length ? (
        <div className="overflow-x-auto rounded-2xl border border-slate-200 bg-white">
          <table className="w-full min-w-[1180px] text-left text-sm">
            <thead className="bg-slate-50 text-slate-600"><tr>
              <th className="p-4">Date</th><th className="p-4">Queue #</th><th className="p-4">Reference</th><th className="p-4">Patient</th><th className="p-4">Doctor</th><th className="p-4">Time</th><th className="p-4">Type</th><th className="p-4">Status</th><th className="p-4">Payment</th><th className="p-4">Actions</th>
            </tr></thead>
            <tbody className="divide-y divide-slate-100">{data.map((entry) => (
              <tr key={entry.id}>
                <td className="p-4">{entry.sessionDate}</td><td className="p-4 font-semibold">{entry.appointmentNumber}</td><td className="p-4">{entry.bookingRef}</td><td className="p-4">{entry.patientName}</td><td className="p-4">{entry.doctorName}</td><td className="p-4">{entry.sessionTime}</td><td className="p-4">{entry.sessionType}</td><td className="p-4">{entry.status.replaceAll("_", " ")}</td>
                <td className="p-4">
                  {entry.paymentStatus === "PAID" ? <span>{entry.paymentMethod} · Rs. {entry.paidAmount?.toFixed(2)}</span> : <span>Pending · Rs. {entry.fee.toFixed(2)}</span>}
                </td>
                <td className="space-x-2 p-4">
                  <div className="flex min-w-[270px] flex-wrap items-center gap-2">
                    {entry.status === "BOOKED" && entry.sessionType === "PHYSICAL" ? <button disabled={busyId === entry.id} onClick={() => void updateStatus(entry)} className="rounded-md bg-teal-700 px-3 py-1.5 font-medium text-white disabled:opacity-60">Arrived</button> : null}
                    {entry.paymentStatus !== "PAID" && entry.status !== "CANCELLED" ? (
                      <form onSubmit={(event) => void recordPayment(event, entry)} className="flex flex-wrap items-center gap-1">
                        <select aria-label={`Payment method for appointment ${entry.appointmentNumber}`} className="rounded border border-slate-300 p-1.5" value={paymentMethods[entry.id] ?? "CASH"} onChange={(event) => setPaymentMethods({ ...paymentMethods, [entry.id]: event.target.value as "CASH" | "CARD" })}><option value="CASH">Cash</option><option value="CARD">Card</option></select>
                        <input aria-label={`Payment amount for appointment ${entry.appointmentNumber}`} type="number" min="0" step="0.01" className="w-24 rounded border border-slate-300 p-1.5" value={paymentAmounts[entry.id] ?? entry.fee} onChange={(event) => setPaymentAmounts({ ...paymentAmounts, [entry.id]: event.target.value })} />
                        <button disabled={busyId === entry.id} className="rounded-md border border-slate-300 px-2 py-1.5 font-medium disabled:opacity-60">{busyId === entry.id ? "Saving…" : "Record payment"}</button>
                      </form>
                    ) : null}
                  </div>
                </td>
              </tr>
            ))}</tbody>
          </table>
        </div>
      ) : null}
    </PageShell>
  );
}

type WalkInResponse = { id: number; appointmentNumber: number; bookingRef: string };
type WalkInState = {
  newPatient: {
    fullName: string;
    nic: string;
    dateOfBirth: string;
    gender: "MALE" | "FEMALE" | "OTHER";
    phone: string;
    address: string;
  };
  sessionId: string;
};

const initialWalkIn: WalkInState = {
  newPatient: {
    fullName: "",
    nic: "",
    dateOfBirth: "",
    gender: "MALE",
    phone: "",
    address: "",
  },
  sessionId: "",
};

export function ManagerWalkIn({ initialData, initialError }: Props<SessionSummary[]>) {
  const [sessions, setSessions] = useState(initialData ?? []);
  const [loading, setLoading] = useState(!initialData && !initialError);
  const [error, setError] = useState(initialError ?? "");
  const [values, setValues] = useState(initialWalkIn);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [confirmation, setConfirmation] = useState<WalkInResponse | null>(null);
  const physicalSessions = sessions.filter((session) => session.sessionType === "PHYSICAL");
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setSessions(await api.get<SessionSummary[]>("/sessions?status=OPEN"));
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = walkInSchema.safeParse(values);
    if (!parsed.success) {
      setFieldErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
      return;
    }
    setFieldErrors({});
    setBusy(true);
    setError("");
    setConfirmation(null);
    try {
      setConfirmation(await api.post<WalkInResponse>("/manager/reception/walk-in", parsed.data));
      setValues(initialWalkIn);
      await load();
    } catch (reason) {
      const fieldErrors = getServerFieldErrors(reason);
      if (fieldErrors.length) {
        setFieldErrors((previous) => ({
          ...previous,
          ...Object.fromEntries(fieldErrors.map((item) => [item.field, item.message])),
        }));
      } else setError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell title="Walk-in booking" description="Register a walk-in patient and reserve a number in an open session.">
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} retry={() => void load()} /> : null}
      {confirmation ? <div className="mb-5"><Notice tone="success">Walk-in booked. Queue number {confirmation.appointmentNumber}; reference {confirmation.bookingRef}.</Notice></div> : null}
      {!loading && !physicalSessions.length ? <div className="mb-5"><EmptyState>No open physical sessions are available for walk-in bookings.</EmptyState></div> : null}
      {physicalSessions.length ? (
        <form onSubmit={submit} className="grid max-w-4xl gap-5 rounded-2xl border border-slate-200 bg-white p-6 sm:grid-cols-2">
          <Field label="Patient name" error={fieldErrors["newPatient.fullName"]}><input required className={inputClass} value={values.newPatient.fullName} onChange={(event) => setValues({ ...values, newPatient: { ...values.newPatient, fullName: event.target.value } })} /></Field>
          <Field label="NIC" error={fieldErrors["newPatient.nic"]}><input required className={inputClass} value={values.newPatient.nic} onChange={(event) => setValues({ ...values, newPatient: { ...values.newPatient, nic: event.target.value } })} /></Field>
          <Field label="Date of birth" error={fieldErrors["newPatient.dateOfBirth"]}><input required type="date" className={inputClass} value={values.newPatient.dateOfBirth} onChange={(event) => setValues({ ...values, newPatient: { ...values.newPatient, dateOfBirth: event.target.value } })} /></Field>
          <Field label="Gender" error={fieldErrors["newPatient.gender"]}><select className={inputClass} value={values.newPatient.gender} onChange={(event) => setValues({ ...values, newPatient: { ...values.newPatient, gender: event.target.value as WalkInState["newPatient"]["gender"] } })}><option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option></select></Field>
          <Field label="Mobile number" error={fieldErrors["newPatient.phone"]}><input required type="tel" className={inputClass} value={values.newPatient.phone} onChange={(event) => setValues({ ...values, newPatient: { ...values.newPatient, phone: event.target.value } })} /></Field>
          <Field label="Address" error={fieldErrors["newPatient.address"]}><input required className={inputClass} value={values.newPatient.address} onChange={(event) => setValues({ ...values, newPatient: { ...values.newPatient, address: event.target.value } })} /></Field>
          <div className="sm:col-span-2"><Field label="Session" error={fieldErrors.sessionId}><select required className={inputClass} value={values.sessionId} onChange={(event) => setValues({ ...values, sessionId: event.target.value })}><option value="">Select an open session</option>{physicalSessions.map((session) => <option key={session.id} value={session.id}>{session.doctor.fullName} · {session.sessionDate} {session.startTime} · {session.sessionType}</option>)}</select></Field></div>
          <div className="sm:col-span-2"><button disabled={busy} className="rounded-lg bg-teal-700 px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? "Booking…" : "Create walk-in booking"}</button></div>
        </form>
      ) : null}
    </PageShell>
  );
}

export function ManagerFeedback({ initialData, initialError }: Props<FeedbackData>) {
  const [feedback, setFeedback] = useState<Feedback[]>(Array.isArray(initialData) ? initialData : initialData?.feedback ?? []);
  const [loading, setLoading] = useState(!initialData && !initialError);
  const [error, setError] = useState(initialError ?? "");
  const [busyId, setBusyId] = useState<number | null>(null);
  const [message, setMessage] = useState("");
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const page = await api.get<PageResponse<Feedback>>("/manager/feedback?status=PENDING");
      setFeedback(page.content);
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, []);
  async function moderate(id: number, status: "APPROVED" | "HIDDEN") {
    setBusyId(id);
    setError("");
    setMessage("");
    try {
      await api.patch(`/manager/feedback/${id}/status`, { status });
      setMessage(`Feedback ${status.toLowerCase()}.`);
      await refresh();
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setBusyId(null);
    }
  }
  return (
    <PageShell title="Feedback moderation" description="Review ratings and approve or reject comments for public display.">
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} retry={() => void refresh()} /> : null}
      {message ? <div className="mb-4"><Notice tone="success">{message}</Notice></div> : null}
      {!loading && !error && !feedback.length ? <EmptyState>No feedback is waiting for review.</EmptyState> : null}
      <div className="space-y-4">{feedback.map((item) => (
        <article key={item.id} className="rounded-2xl border border-slate-200 bg-white p-5">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div><h2 className="font-semibold">{item.doctorName}</h2><StarRating value={item.rating} readOnly label={`${item.rating} out of 5 stars`} /></div>
            <span className="rounded-full bg-amber-50 px-3 py-1 text-xs font-semibold text-amber-900">{item.status}</span>
          </div>
          {item.comment ? <p className="mt-3 whitespace-pre-wrap text-slate-700">{item.comment}</p> : <p className="mt-3 text-sm text-slate-500">No written comment.</p>}
          {item.status === "PENDING" ? <div className="mt-4 flex gap-2">
            <button disabled={busyId === item.id} onClick={() => void moderate(item.id, "APPROVED")} className="rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white disabled:opacity-60">Approve</button>
            <button disabled={busyId === item.id} onClick={() => void moderate(item.id, "HIDDEN")} className="rounded-lg border border-slate-300 px-4 py-2 font-semibold disabled:opacity-60">Hide</button>
          </div> : null}
        </article>
      ))}</div>
    </PageShell>
  );
}

export function ManagerDashboard({ initialData, initialError }: Props<DashboardData>) {
  const { data, loading, error, refresh } = useRemote("/manager/dashboard/today", initialData, initialError);
  return (
    <PageShell title="Manager dashboard" description="A snapshot of today’s clinic operations.">
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} retry={() => void refresh()} /> : null}
      {data && !error ? <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
        {[
          ["Appointments today", data.totalAppointmentsToday],
          ["Paid today", data.paidToday],
          ["Revenue today", `Rs. ${data.revenueToday.toFixed(2)}`],
        ].map(([label, count]) => <article key={label} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-3xl font-bold text-slate-900">{count ?? "—"}</p></article>)}
      </div> : null}
      {data?.sessions?.length ? <section className="mt-8"><h2 className="mb-3 text-xl font-semibold">Today’s sessions</h2><div className="grid gap-3 md:grid-cols-2">{data.sessions.map((session) => <article key={session.sessionId} className="rounded-xl border border-slate-200 bg-white p-4"><div className="flex items-start justify-between gap-3"><h3 className="font-semibold">{session.doctorName}</h3><span className="text-sm text-slate-500">{session.status}</span></div><p className="mt-1 text-sm text-slate-600">{session.startTime} · {session.sessionType}</p><p className="mt-3 text-sm">Booked {session.booked} · Arrived {session.arrived} · Completed {session.completed} · Serving #{session.nowServing}</p></article>)}</div></section> : null}
      <nav className="mt-8 flex flex-wrap gap-3"><a className="rounded-lg border border-slate-300 px-4 py-2 font-medium" href="/manager/reception">Reception</a><a className="rounded-lg border border-slate-300 px-4 py-2 font-medium" href="/manager/walk-in">Walk-in booking</a><a className="rounded-lg border border-slate-300 px-4 py-2 font-medium" href="/manager/feedback">Feedback</a><a className="rounded-lg border border-slate-300 px-4 py-2 font-medium" href="/manager/reports">Reports</a></nav>
    </PageShell>
  );
}

export function ManagerReports({ initialData, initialError }: Props<ReportData>) {
  const [from, setFrom] = useState(initialData?.summary.from ?? "");
  const [to, setTo] = useState(initialData?.summary.to ?? "");
  const [data, setData] = useState(initialData);
  const [loading, setLoading] = useState(!initialData && !initialError);
  const [error, setError] = useState(initialError ?? "");
  const load = useCallback(async (start = from, end = to) => {
    setLoading(true);
    try {
      const query = new URLSearchParams();
      if (start) query.set("from", start);
      if (end) query.set("to", end);
      const suffix = query.toString() ? `?${query.toString()}` : "";
      const [summary, perDay] = await Promise.all([
        api.get<ReportData["summary"]>(`/manager/reports/summary${suffix}`),
        api.get<ReportData["perDay"]>(`/manager/reports/appointments-per-day${suffix}`),
      ]);
      setData({ summary, perDay });
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, [from, to]);
  return (
    <PageShell title="Reports" description="View appointment totals and session activity for a date range.">
      <form className="mb-6 flex flex-wrap items-end gap-4 rounded-2xl border border-slate-200 bg-white p-5" onSubmit={(event) => { event.preventDefault(); void load(from, to); }}>
        <Field label="From"><input type="date" className={inputClass} value={from} max={to} onChange={(event) => setFrom(event.target.value)} /></Field>
        <Field label="To"><input type="date" className={inputClass} value={to} min={from} onChange={(event) => setTo(event.target.value)} /></Field>
        <button disabled={loading} className="rounded-lg bg-teal-700 px-5 py-2.5 font-semibold text-white disabled:opacity-60">Run report</button>
      </form>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} retry={() => void load()} /> : null}
      {data && !error ? <>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[["Total appointments", data.summary.physicalCount + data.summary.onlineCount], ["Physical", data.summary.physicalCount], ["Online", data.summary.onlineCount], ["No-show rate", `${(data.summary.noShowRate * 100).toFixed(1)}%`], ["Revenue", `Rs. ${data.summary.revenue.toFixed(2)}`]].map(([label, value]) => <article key={label} className="rounded-xl border border-slate-200 bg-white p-5"><p className="text-sm text-slate-500">{label}</p><p className="mt-2 text-2xl font-bold">{value ?? "—"}</p></article>)}
        </div>
        <section className="mt-8"><h2 className="mb-3 text-xl font-semibold">Appointments per day</h2>{data.perDay.length ? (
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white"><table className="w-full min-w-[580px] text-left text-sm"><thead className="bg-slate-50"><tr><th className="p-4">Date</th><th className="p-4">Total</th><th className="p-4">Physical</th><th className="p-4">Online</th></tr></thead><tbody className="divide-y divide-slate-100">{data.perDay.map((day) => <tr key={day.date}><td className="p-4">{day.date}</td><td className="p-4">{day.total}</td><td className="p-4">{day.physical}</td><td className="p-4">{day.online}</td></tr>)}</tbody></table></div>
        ) : <EmptyState>No appointment activity found for this period.</EmptyState>}</section>
        {data.summary.topDoctors.length ? (
          <section className="mt-8">
            <h2 className="mb-3 text-xl font-semibold">Top doctors</h2>
            <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
              {data.summary.topDoctors.map((doctor) => (
                <li key={doctor.doctorId} className="flex justify-between gap-4 p-4">
                  <span>{doctor.name}</span>
                  <span className="font-semibold">{doctor.appointments} appointments</span>
                </li>
              ))}
            </ul>
          </section>
        ) : null}
      </> : null}
    </PageShell>
  );
}
