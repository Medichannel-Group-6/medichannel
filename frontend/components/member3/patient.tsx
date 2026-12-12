"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";

import { ApiError, api } from "@/lib/api";
import { mapAppointment } from "@/lib/appointment-mappers";
import {
  bookingSchema,
  feedbackSchema,
  getServerFieldErrors,
  patientProfileSchema,
} from "@/lib/validators";
import type {
  Appointment,
  AppointmentWire,
  PageResponse,
  PatientProfile,
  SessionSummary,
} from "@/lib/types/appointment";
import {
  AppointmentCard,
  EmptyState,
  ErrorState,
  Field,
  inputClass,
  LoadingState,
  Notice,
  PageShell,
  QueuePosition,
  StarRating,
} from "@/components/member3/ui";

type Props<T> = { initialData?: T; initialError?: string };
type FeedbackList = { appointments?: Appointment[] };

function appointmentsFrom(page: PageResponse<AppointmentWire>) {
  return page.content.map(mapAppointment);
}

async function fetchAppointments(scope: "upcoming" | "past") {
  return appointmentsFrom(await api.get<PageResponse<AppointmentWire>>(`/patient/appointments?scope=${scope}`));
}

async function fetchAllAppointments() {
  const [upcoming, past] = await Promise.all([fetchAppointments("upcoming"), fetchAppointments("past")]);
  return [...upcoming, ...past];
}

function messageOf(error: unknown) {
  return error instanceof ApiError ? error.message : "Something went wrong. Please try again.";
}

export function PatientHome({ initialData, initialError }: Props<Appointment[]>) {
  const [appointments, setAppointments] = useState(initialData ?? []);
  const [error, setError] = useState(initialError ?? "");
  const [loading, setLoading] = useState(!initialData && !initialError);

  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setAppointments(await fetchAppointments("upcoming"));
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, []);

  const next = appointments.find((item) => item.status === "BOOKED" || item.status === "ARRIVED");
  return (
    <PageShell
      title="Welcome to MediChannel"
      description="Manage your appointments and keep track of your care."
      action={<Link className="rounded-lg bg-teal-700 px-4 py-2.5 font-semibold text-white hover:bg-teal-800" href="/patient/book">Book an appointment</Link>}
    >
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} retry={() => void refresh()} /> : null}
      {!loading && !error && !appointments.length ? (
        <EmptyState>
          <p>You do not have any appointments yet.</p>
          <Link className="mt-3 inline-block font-semibold text-teal-800 underline" href="/patient/book">Find a session</Link>
        </EmptyState>
      ) : null}
      {!loading && !error && next ? (
        <section className="mb-8 grid gap-5 lg:grid-cols-[1fr_auto]">
          <AppointmentCard appointment={next} />
          <QueuePosition
            appointmentNumber={next.appointmentNumber}
            nowServingNumber={next.session.nowServingNumber}
            patientsBefore={next.patientsBefore}
            estimatedTime={next.estimatedTime}
          />
        </section>
      ) : null}
      <nav aria-label="Patient services" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {[
          ["/patient/appointments", "Appointments", "View upcoming and past appointments"],
          ["/patient/profile", "My profile", "Keep your contact details up to date"],
          ["/patient/feedback", "Feedback", "Rate a completed appointment"],
          ["/patient/book", "Book a session", "Browse available doctor sessions"],
        ].map(([href, title, description]) => (
          <Link key={href} href={href} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm hover:border-teal-400">
            <h2 className="font-semibold text-slate-900">{title}</h2>
            <p className="mt-2 text-sm text-slate-600">{description}</p>
          </Link>
        ))}
      </nav>
    </PageShell>
  );
}

export function BookingPage({
  initialData,
  initialError,
  selectedSessionId,
}: Props<SessionSummary[]> & { selectedSessionId?: string }) {
  const router = useRouter();
  const [sessions, setSessions] = useState(initialData ?? []);
  const [loading, setLoading] = useState(!initialData && !initialError);
  const [error, setError] = useState(initialError ?? "");
  const [sessionId, setSessionId] = useState(selectedSessionId ?? "");
  const [reason, setReason] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [submitting, setSubmitting] = useState(false);

  const loadSessions = useCallback(async () => {
    setLoading(true);
    try {
      setSessions(await api.get<SessionSummary[]>("/sessions?status=OPEN"));
      setError("");
    } catch (reasonError) {
      setError(messageOf(reasonError));
    } finally {
      setLoading(false);
    }
  }, []);

  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = bookingSchema.safeParse({ sessionId, reason });
    if (!parsed.success) {
      setFieldErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
      return;
    }
    setFieldErrors({});
    setSubmitting(true);
    try {
      const created = mapAppointment(await api.post<AppointmentWire>("/patient/appointments", parsed.data));
      router.push(`/patient/book/confirmation/${created.id}`);
    } catch (reasonError) {
      const fieldErrors = getServerFieldErrors(reasonError);
      if (fieldErrors.length) {
        setFieldErrors((previous) => ({
          ...previous,
          ...Object.fromEntries(fieldErrors.map((item) => [item.field, item.message])),
        }));
      } else setError(messageOf(reasonError));
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <PageShell title="Book an appointment" description="Choose an open session. Your queue number is assigned when booking is confirmed.">
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} retry={() => void loadSessions()} /> : null}
      {!loading && !error && !sessions.length ? <EmptyState>No sessions are currently open for booking. Please check again later.</EmptyState> : null}
      {!loading && sessions.length && !selectedSessionId ? (
        <section className="grid gap-4 md:grid-cols-2">
          {sessions.map((session) => (
            <article key={session.id} className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="font-semibold">{session.doctor.fullName}</h2>
              <p className="mt-1 text-sm text-slate-600">{session.doctor.specialisation}</p>
              <p className="mt-3 text-sm">{session.sessionDate} · {session.startTime} · {session.sessionType}</p>
              <p className="mt-1 text-sm">Fee: Rs. {session.fee}{session.numbersLeft !== undefined ? ` · ${session.numbersLeft} places left` : ""}</p>
              <Link href={`/patient/book/${session.id}`} className="mt-4 inline-block rounded-lg bg-teal-700 px-4 py-2 font-semibold text-white">Choose session</Link>
            </article>
          ))}
        </section>
      ) : null}
      {!loading && sessions.length && selectedSessionId ? (
        <form onSubmit={submit} className="max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          {(() => {
            const selected = sessions.find((session) => String(session.id) === selectedSessionId);
            return selected ? (
              <div className="rounded-xl bg-slate-50 p-4">
                <h2 className="font-semibold">{selected.doctor.fullName}</h2>
                <p className="mt-1 text-sm text-slate-600">{selected.doctor.specialisation}</p>
                <p className="mt-2 text-sm">{selected.sessionDate} · {selected.startTime} · {selected.sessionType} · Rs. {selected.fee}</p>
                <Link href="/patient/book" className="mt-2 inline-block text-sm font-medium text-teal-800 underline">Choose a different session</Link>
              </div>
            ) : <ErrorState message="That session is not available for booking." />;
          })()}
          <input type="hidden" name="sessionId" value={sessionId} />
          <Field label="Reason for visit" error={fieldErrors.reason}>
            <textarea required minLength={3} className={inputClass} rows={4} maxLength={500} value={reason} onChange={(event) => setReason(event.target.value)} />
          </Field>
          {error ? <Notice tone="error">{error}</Notice> : null}
          <button disabled={submitting || !sessions.some((session) => String(session.id) === selectedSessionId)} className="rounded-lg bg-teal-700 px-5 py-3 font-semibold text-white disabled:cursor-not-allowed disabled:opacity-60">
            {submitting ? "Booking…" : "Confirm booking"}
          </button>
        </form>
      ) : null}
    </PageShell>
  );
}

export function AppointmentList({ initialData, initialError }: Props<Appointment[]>) {
  const [appointments, setAppointments] = useState(initialData ?? []);
  const [error, setError] = useState(initialError ?? "");
  const [loading, setLoading] = useState(!initialData && !initialError);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setAppointments(await fetchAllAppointments());
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, []);
  return (
    <PageShell title="My appointments" description="Review your booking details and appointment status." action={<Link className="font-semibold text-teal-800 underline" href="/patient/book">Book a session</Link>}>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} retry={() => void refresh()} /> : null}
      {!loading && !error && !appointments.length ? <EmptyState>You have no appointments.</EmptyState> : null}
      {!loading && !error ? <div className="grid gap-4 md:grid-cols-2">{appointments.map((appointment) => <AppointmentCard key={appointment.id} appointment={appointment} />)}</div> : null}
    </PageShell>
  );
}

export function AppointmentDetail({ appointmentId, initialData, initialError }: Props<Appointment> & { appointmentId: string }) {
  const [appointment, setAppointment] = useState(initialData);
  const [error, setError] = useState(initialError ?? "");
  const [loading, setLoading] = useState(!initialData && !initialError);
  const [busy, setBusy] = useState(false);
  const [actionError, setActionError] = useState("");
  const [session, setSession] = useState<SessionSummary | undefined>(initialData?.session);
  const [cancelled, setCancelled] = useState(false);
  const router = useRouter();
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      const result = mapAppointment(await api.get<AppointmentWire>(`/patient/appointments/${appointmentId}`));
      setAppointment(result);
      setSession(result.session);
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, [appointmentId]);
  // Keep the displayed queue position fresh without requiring a websocket connection.
  useEffect(() => {
    if (!appointment || (appointment.status !== "BOOKED" && appointment.status !== "ARRIVED")) return;
    const timer = window.setInterval(() => {
      api.get<SessionSummary>(`/sessions/${appointment.sessionId}`)
        .then(setSession)
        .catch(() => undefined);
    }, 30_000);
    return () => window.clearInterval(timer);
  }, [appointment]);

  async function cancel() {
    setBusy(true);
    setActionError("");
    try {
      await api.post(`/patient/appointments/${appointmentId}/cancel`);
      setCancelled(true);
      await refresh();
      router.refresh();
    } catch (reason) {
      setActionError(messageOf(reason));
    } finally {
      setBusy(false);
    }
  }

  return (
    <PageShell title="Appointment details" action={<Link href="/patient/appointments" className="font-medium text-teal-800 underline">All appointments</Link>}>
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} retry={() => void refresh()} /> : null}
      {appointment && !error ? (
        <div className="grid gap-5 md:grid-cols-[1fr_320px]">
          <div className="space-y-5">
            <AppointmentCard appointment={appointment} />
            {appointment.reason ? <section className="rounded-xl border border-slate-200 p-5"><h2 className="font-semibold">Reason for visit</h2><p className="mt-2 text-slate-700">{appointment.reason}</p></section> : null}
            {actionError ? <Notice tone="error">{actionError}</Notice> : null}
            {cancelled ? <Notice tone="success">Your cancellation request was processed.</Notice> : null}
            {appointment.canCancel ?? ["BOOKED", "ARRIVED"].includes(appointment.status) ? (
              <button onClick={() => void cancel()} disabled={busy} className="rounded-lg border border-rose-300 px-4 py-2 font-semibold text-rose-800 disabled:opacity-60">
                {busy ? "Cancelling…" : "Cancel appointment"}
              </button>
            ) : null}
            {appointment.canGiveFeedback ? <Link className="ml-4 font-semibold text-teal-800 underline" href={`/patient/appointments/${appointment.id}/feedback`}>Leave feedback</Link> : null}
          </div>
          {appointment.status === "BOOKED" || appointment.status === "ARRIVED" ? (
            <QueuePosition appointmentNumber={appointment.appointmentNumber} nowServingNumber={session?.nowServingNumber} patientsBefore={appointment.patientsBefore} estimatedTime={appointment.estimatedTime} />
          ) : null}
        </div>
      ) : null}
    </PageShell>
  );
}

export function BookingConfirmation({ appointmentId, initialData, initialError }: Props<Appointment> & { appointmentId: string }) {
  const [appointment, setAppointment] = useState(initialData);
  const [error, setError] = useState(initialError ?? "");
  const [loading, setLoading] = useState(!initialData && !initialError);
  const refresh = useCallback(async () => {
    setLoading(true);
    try {
      setAppointment(mapAppointment(await api.get<AppointmentWire>(`/patient/appointments/${appointmentId}`)));
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, [appointmentId]);
  return (
    <PageShell title="Booking confirmed" description="Your appointment has been reserved. Keep your reference number for your visit.">
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} retry={() => void refresh()} /> : null}
      {appointment && !error ? (
        <div className="max-w-2xl space-y-5">
          <Notice tone="success">Your booking is confirmed.</Notice>
          <AppointmentCard appointment={appointment} />
          <QueuePosition appointmentNumber={appointment.appointmentNumber} nowServingNumber={appointment.session.nowServingNumber} patientsBefore={appointment.patientsBefore} estimatedTime={appointment.estimatedTime} />
          <Link href="/patient/appointments" className="inline-block font-semibold text-teal-800 underline">View all appointments</Link>
        </div>
      ) : null}
    </PageShell>
  );
}

export function PatientProfilePage({ initialData, initialError }: Props<PatientProfile>) {
  const [profile, setProfile] = useState<PatientProfile | undefined>(initialData);
  const [loading, setLoading] = useState(!initialData && !initialError);
  const [error, setError] = useState(initialError ?? "");
  const [saved, setSaved] = useState(false);
  const [busy, setBusy] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const load = useCallback(async () => {
    setLoading(true);
    try {
      setProfile(await api.get<PatientProfile>("/patient/profile"));
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, []);
  async function save(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!profile) return;
    const parsed = patientProfileSchema.safeParse(profile);
    if (!parsed.success) {
      setFieldErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
      return;
    }
    setFieldErrors({});
    setBusy(true);
    setSaved(false);
    try {
      setProfile(await api.put<PatientProfile>("/patient/profile", parsed.data));
      setSaved(true);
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
    <PageShell title="My profile" description="Update the contact information linked to your patient account.">
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} retry={() => void load()} /> : null}
      {saved ? <div className="mb-5"><Notice tone="success">Profile updated.</Notice></div> : null}
      {profile && !loading ? (
        <form onSubmit={save} className="grid max-w-3xl gap-5 rounded-2xl border border-slate-200 bg-white p-6 sm:grid-cols-2">
          <Field label="Full name" error={fieldErrors.fullName}><input className={inputClass} value={profile.fullName} onChange={(event) => setProfile({ ...profile, fullName: event.target.value })} /></Field>
          <Field label="Gender" error={fieldErrors.gender}>
            <select className={inputClass} value={profile.gender} onChange={(event) => setProfile({ ...profile, gender: event.target.value as PatientProfile["gender"] })}>
              <option value="MALE">Male</option><option value="FEMALE">Female</option><option value="OTHER">Other</option>
            </select>
          </Field>
          <Field label="Mobile number" error={fieldErrors.phone}><input type="tel" className={inputClass} value={profile.phone} onChange={(event) => setProfile({ ...profile, phone: event.target.value })} /></Field>
          <Field label="Address" error={fieldErrors.address}><input className={inputClass} value={profile.address} onChange={(event) => setProfile({ ...profile, address: event.target.value })} /></Field>
          <div className="sm:col-span-2"><button disabled={busy} className="rounded-lg bg-teal-700 px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? "Saving…" : "Save changes"}</button></div>
        </form>
      ) : null}
    </PageShell>
  );
}

export function PatientFeedbackPage({
  initialData,
  initialError,
  selectedAppointmentId,
}: Props<FeedbackList> & { selectedAppointmentId?: string }) {
  const [data, setData] = useState(initialData ?? {});
  const [loading, setLoading] = useState(!initialData && !initialError);
  const [error, setError] = useState(initialError ?? "");
  const [rating, setRating] = useState(0);
  const [comment, setComment] = useState("");
  const [appointmentId, setAppointmentId] = useState("");
  const [fieldErrors, setFieldErrors] = useState<Record<string, string>>({});
  const [busy, setBusy] = useState(false);
  const [success, setSuccess] = useState(false);
  const load = useCallback(async () => {
    setLoading(true);
    try {
      const page = await api.get<PageResponse<AppointmentWire>>("/patient/appointments?scope=past");
      const past = appointmentsFrom(page);
      const completedDetails = await Promise.all(
        past.filter((item) => item.status === "COMPLETED").map(async (item) => {
          try {
            return mapAppointment(await api.get<AppointmentWire>(`/patient/appointments/${item.id}`));
          } catch {
            return item;
          }
        }),
      );
      setData({ appointments: completedDetails.filter((item) => item.canGiveFeedback) });
      setError("");
    } catch (reason) {
      setError(messageOf(reason));
    } finally {
      setLoading(false);
    }
  }, []);
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsed = feedbackSchema.safeParse({ appointmentId, rating, comment });
    if (!parsed.success) {
      setFieldErrors(Object.fromEntries(parsed.error.issues.map((issue) => [String(issue.path[0]), issue.message])));
      return;
    }
    setBusy(true);
    setFieldErrors({});
    try {
      await api.post(`/patient/appointments/${parsed.data.appointmentId}/feedback`, {
        rating: parsed.data.rating,
        comment: parsed.data.comment,
      });
      setSuccess(true);
      setData((previous) => ({
        ...previous,
        appointments: previous.appointments?.filter((item) => item.id !== parsed.data.appointmentId),
      }));
      setAppointmentId("");
      setRating(0);
      setComment("");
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
  const eligible = (data.appointments ?? []).filter((item) =>
    selectedAppointmentId ? String(item.id) === selectedAppointmentId : true,
  );
  return (
    <PageShell title="Feedback" description="Share a rating for a completed appointment. Your comment is reviewed before public display.">
      {loading ? <LoadingState /> : null}
      {error ? <ErrorState message={error} retry={() => void load()} /> : null}
      {success ? <div className="mb-5"><Notice tone="success">Thank you. Your feedback has been submitted for review.</Notice></div> : null}
      {!loading && !error && !eligible.length ? <EmptyState>There are no completed appointments available for feedback.</EmptyState> : null}
      {eligible.length ? (
        <form onSubmit={submit} className="max-w-2xl space-y-5 rounded-2xl border border-slate-200 bg-white p-6">
          <Field label="Completed appointment" error={fieldErrors.appointmentId}>
            <select className={inputClass} value={appointmentId} onChange={(event) => setAppointmentId(event.target.value)} required>
              <option value="">Choose an appointment</option>
              {eligible.map((item) => <option key={item.id} value={item.id}>{item.doctor?.fullName ?? item.session.doctor.fullName} · {item.session.sessionDate} · #{item.appointmentNumber}</option>)}
            </select>
          </Field>
          <Field label="Rating" error={fieldErrors.rating}><StarRating value={rating} onChange={setRating} label="Choose a rating from one to five stars" /></Field>
          <Field label="Comment (optional)" error={fieldErrors.comment}><textarea className={inputClass} rows={4} maxLength={1000} value={comment} onChange={(event) => setComment(event.target.value)} /></Field>
          <button disabled={busy} className="rounded-lg bg-teal-700 px-5 py-3 font-semibold text-white disabled:opacity-60">{busy ? "Submitting…" : "Submit feedback"}</button>
        </form>
      ) : null}
    </PageShell>
  );
}
