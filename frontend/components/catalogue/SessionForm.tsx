"use client";

import type { FormEvent, ReactNode } from "react";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { ApiError, api } from "@/lib/api";

type SessionType = "PHYSICAL" | "ONLINE";
type SessionStatus = "SCHEDULED" | "OPEN" | "IN_PROGRESS" | "COMPLETED" | "CANCELLED";

type DoctorOption = {
  id: number;
  fullName: string;
  active?: boolean;
};

type RoomOption = {
  id: number;
  code: string;
  name: string;
  active?: boolean;
};

type ManagerSession = {
  id: number;
  doctorId: number;
  roomId: number | null;
  sessionDate: string;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
  maxPatients: number;
  minutesPerPatient: number;
  fee: number;
  status: SessionStatus;
  delayMinutes: number;
  lastIssuedNumber: number;
  doctorName: string;
  roomName: string | null;
};

type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

type SessionFormValues = {
  doctorId: string;
  roomId: string;
  sessionDate: string;
  startTime: string;
  endTime: string;
  sessionType: SessionType;
  maxPatients: number;
  minutesPerPatient: number;
};

const sessionSchema = z.object({
  doctorId: z.string().regex(/^[1-9]\d*$/, "Choose a doctor."),
  roomId: z.string(),
  sessionDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, "Choose a session date."),
  startTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid start time."),
  endTime: z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Enter a valid end time."),
  sessionType: z.enum(["PHYSICAL", "ONLINE"]),
  maxPatients: z.number().int().min(1, "Enter at least 1 patient.").max(60, "Maximum is 60 patients."),
  minutesPerPatient: z.number().int().min(5, "Minimum is 5 minutes.").max(30, "Maximum is 30 minutes."),
}).superRefine((values, context) => {
  if (values.startTime && values.endTime && values.endTime <= values.startTime) {
    context.addIssue({
      code: "custom",
      path: ["endTime"],
      message: "End time must be after start time.",
    });
  }
  if (values.sessionType === "PHYSICAL" && !values.roomId) {
    context.addIssue({
      code: "custom",
      path: ["roomId"],
      message: "Choose a room for a physical session.",
    });
  }
  if (values.sessionType === "ONLINE" && values.roomId) {
    context.addIssue({
      code: "custom",
      path: ["roomId"],
      message: "Online sessions cannot have a room.",
    });
  }
});

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed. Please try again.";
}

function asItems<T>(response: T[] | { content: T[] }): T[] {
  return Array.isArray(response) ? response : response.content;
}

function todayInColombo(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Colombo",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const part = (type: string) => parts.find((value) => value.type === type)?.value ?? "";
  return `${part("year")}-${part("month")}-${part("day")}`;
}

function formatSessionDate(value: string): string {
  const date = new Date(`${value}T00:00:00+05:30`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-LK", {
    dateStyle: "medium",
    timeZone: "Asia/Colombo",
  }).format(date);
}

function formatSessionTime(value: string): string {
  const normalized = value.length === 5 ? `${value}:00` : value;
  const date = new Date(`2020-01-01T${normalized}+05:30`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: "Asia/Colombo",
  }).format(date);
}

function LoadingState({ message }: { message: string }) {
  return <p role="status" aria-live="polite" className="rounded-lg bg-slate-50 p-5 text-slate-600">{message}</p>;
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900">
      <p>{message}</p>
      <button type="button" onClick={onRetry} className="mt-3 min-h-10 rounded-lg border border-red-300 px-4 font-semibold">
        Retry
      </button>
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/50 p-4">
      <section role="dialog" aria-modal="true" aria-label={title} className="my-auto w-full max-w-xl rounded-2xl bg-white p-5 shadow-xl sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="min-h-9 min-w-9 rounded-lg text-xl hover:bg-slate-100">
            ×
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

type SessionFormProps = {
  doctors: DoctorOption[];
  rooms: RoomOption[];
  initialValue?: ManagerSession;
  onSaved: () => void;
  onCancel: () => void;
};

/** Creates or edits a session and maps validation and overlap errors to the form. */
export function SessionForm({ doctors, rooms, initialValue, onSaved, onCancel }: SessionFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    register,
    handleSubmit,
    setError,
    setValue,
    formState: { errors, isSubmitting },
  } = useForm<SessionFormValues>({
    resolver: zodResolver(sessionSchema),
    defaultValues: {
      doctorId: initialValue ? String(initialValue.doctorId) : "",
      roomId: initialValue?.roomId ? String(initialValue.roomId) : "",
      sessionDate: initialValue?.sessionDate ?? todayInColombo(),
      startTime: initialValue?.startTime.slice(0, 5) ?? "",
      endTime: initialValue?.endTime.slice(0, 5) ?? "",
      sessionType: initialValue?.sessionType ?? "PHYSICAL",
      maxPatients: initialValue?.maxPatients ?? 20,
      minutesPerPatient: initialValue?.minutesPerPatient ?? 10,
    },
  });
  const sessionType = useWatch({ control, name: "sessionType" });
  const activeDoctors = doctors.filter((doctor) => doctor.active !== false || doctor.id === initialValue?.doctorId);
  const availableRooms = rooms.filter((room) => room.active !== false || room.id === initialValue?.roomId);

  async function save(values: SessionFormValues) {
    setFormError(null);
    const body = {
      doctorId: Number(values.doctorId),
      roomId: values.sessionType === "PHYSICAL" ? Number(values.roomId) : null,
      sessionDate: values.sessionDate,
      startTime: values.startTime,
      endTime: values.endTime,
      sessionType: values.sessionType,
      maxPatients: values.maxPatients,
      minutesPerPatient: values.minutesPerPatient,
      fee: initialValue ? Number(initialValue.fee) : null,
    };

    try {
      if (initialValue) {
        await api.put(`/manager/sessions/${initialValue.id}`, body);
      } else {
        await api.post("/manager/sessions", body);
      }
      onSaved();
    } catch (error) {
      let mapped = false;
      if (error instanceof ApiError) {
        if (error.code === "DOCTOR_OVERLAP") {
          setFormError("This doctor already has a session that overlaps the selected date and time.");
          return;
        }
        if (error.code === "ROOM_OVERLAP") {
          setFormError("This room is already booked for an overlapping session.");
          return;
        }
        for (const fieldError of error.fieldErrors) {
          switch (fieldError.field) {
            case "doctorId":
            case "roomId":
            case "sessionDate":
            case "startTime":
            case "endTime":
            case "sessionType":
            case "maxPatients":
            case "minutesPerPatient":
              setError(fieldError.field, { type: "server", message: fieldError.message });
              mapped = true;
              break;
            case "timeRangeValid":
            case "isTimeRangeValid":
              setError("endTime", { type: "server", message: fieldError.message });
              mapped = true;
              break;
            case "roomConfigurationValid":
            case "isRoomConfigurationValid":
              setError("roomId", { type: "server", message: fieldError.message });
              mapped = true;
              break;
          }
        }
      }
      if (!mapped) setFormError(messageFrom(error));
    }
  }

  const sessionTypeField = register("sessionType");

  return (
    <form onSubmit={handleSubmit(save)} className="space-y-4">
      <div>
        <label htmlFor="session-doctor" className="mb-1 block text-sm font-medium text-slate-800">
          Doctor <span aria-hidden="true">*</span>
        </label>
        <select
          id="session-doctor"
          required
          aria-invalid={Boolean(errors.doctorId)}
          aria-describedby={errors.doctorId ? "session-doctor-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base"
          {...register("doctorId")}
        >
          <option value="">Choose a doctor</option>
          {activeDoctors.map((doctor) => (
            <option key={doctor.id} value={doctor.id}>{doctor.fullName}</option>
          ))}
        </select>
        {errors.doctorId?.message && <p id="session-doctor-error" role="alert" className="mt-1 text-sm text-red-700">{errors.doctorId.message}</p>}
        {activeDoctors.length === 0 && (
          <p role="alert" className="mt-1 text-sm text-red-700">No active doctor profiles are available.</p>
        )}
      </div>

      <div>
        <label htmlFor="session-type" className="mb-1 block text-sm font-medium text-slate-800">
          Session type <span aria-hidden="true">*</span>
        </label>
        <select
          id="session-type"
          aria-invalid={Boolean(errors.sessionType)}
          aria-describedby={errors.sessionType ? "session-type-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base"
          {...sessionTypeField}
          onChange={(event) => {
            sessionTypeField.onChange(event);
            if (event.currentTarget.value === "ONLINE") {
              setValue("roomId", "", { shouldValidate: true });
            }
          }}
        >
          <option value="PHYSICAL">Physical</option>
          <option value="ONLINE">Online</option>
        </select>
        {errors.sessionType?.message && <p id="session-type-error" role="alert" className="mt-1 text-sm text-red-700">{errors.sessionType.message}</p>}
      </div>

      <div>
        <label htmlFor="session-room" className="mb-1 block text-sm font-medium text-slate-800">
          Room {sessionType === "PHYSICAL" && <span aria-hidden="true">*</span>}
        </label>
        <select
          id="session-room"
          disabled={sessionType === "ONLINE"}
          aria-invalid={Boolean(errors.roomId)}
          aria-describedby={errors.roomId ? "session-room-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base disabled:bg-slate-100"
          {...register("roomId")}
        >
          <option value="">{sessionType === "ONLINE" ? "Not required for online sessions" : "Choose a room"}</option>
          {availableRooms.map((room) => (
            <option key={room.id} value={room.id}>{room.code} — {room.name}</option>
          ))}
        </select>
        {errors.roomId?.message && <p id="session-room-error" role="alert" className="mt-1 text-sm text-red-700">{errors.roomId.message}</p>}
        {sessionType === "PHYSICAL" && availableRooms.length === 0 && (
          <p role="alert" className="mt-1 text-sm text-red-700">No active rooms are available for a physical session.</p>
        )}
      </div>

      <div>
        <label htmlFor="session-date" className="mb-1 block text-sm font-medium text-slate-800">
          Date <span aria-hidden="true">*</span>
        </label>
        <input
          id="session-date"
          type="date"
          min={todayInColombo()}
          required
          aria-invalid={Boolean(errors.sessionDate)}
          aria-describedby={errors.sessionDate ? "session-date-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
          {...register("sessionDate")}
        />
        {errors.sessionDate?.message && <p id="session-date-error" role="alert" className="mt-1 text-sm text-red-700">{errors.sessionDate.message}</p>}
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="session-start" className="mb-1 block text-sm font-medium text-slate-800">
            Start time <span aria-hidden="true">*</span>
          </label>
          <input
            id="session-start"
            type="time"
            required
            aria-invalid={Boolean(errors.startTime)}
            aria-describedby={errors.startTime ? "session-start-error" : undefined}
            className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
            {...register("startTime")}
          />
          {errors.startTime?.message && <p id="session-start-error" role="alert" className="mt-1 text-sm text-red-700">{errors.startTime.message}</p>}
        </div>
        <div>
          <label htmlFor="session-end" className="mb-1 block text-sm font-medium text-slate-800">
            End time <span aria-hidden="true">*</span>
          </label>
          <input
            id="session-end"
            type="time"
            required
            aria-invalid={Boolean(errors.endTime)}
            aria-describedby={errors.endTime ? "session-end-error" : undefined}
            className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
            {...register("endTime")}
          />
          {errors.endTime?.message && <p id="session-end-error" role="alert" className="mt-1 text-sm text-red-700">{errors.endTime.message}</p>}
        </div>
      </div>

      <div className="grid gap-4 sm:grid-cols-2">
        <div>
          <label htmlFor="session-max" className="mb-1 block text-sm font-medium text-slate-800">
            Maximum patients <span aria-hidden="true">*</span>
          </label>
          <input
            id="session-max"
            type="number"
            min={1}
            max={60}
            required
            aria-invalid={Boolean(errors.maxPatients)}
            aria-describedby={errors.maxPatients ? "session-max-error" : undefined}
            className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
            {...register("maxPatients", { valueAsNumber: true })}
          />
          {errors.maxPatients?.message && <p id="session-max-error" role="alert" className="mt-1 text-sm text-red-700">{errors.maxPatients.message}</p>}
        </div>
        <div>
          <label htmlFor="session-minutes" className="mb-1 block text-sm font-medium text-slate-800">
            Minutes per patient <span aria-hidden="true">*</span>
          </label>
          <input
            id="session-minutes"
            type="number"
            min={5}
            max={30}
            required
            aria-invalid={Boolean(errors.minutesPerPatient)}
            aria-describedby={errors.minutesPerPatient ? "session-minutes-error" : undefined}
            className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
            {...register("minutesPerPatient", { valueAsNumber: true })}
          />
          {errors.minutesPerPatient?.message && <p id="session-minutes-error" role="alert" className="mt-1 text-sm text-red-700">{errors.minutesPerPatient.message}</p>}
        </div>
      </div>

      {formError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-900">{formError}</p>}
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium hover:bg-slate-50">
          Cancel
        </button>
        <button type="submit" disabled={isSubmitting} className="min-h-11 rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
          {isSubmitting ? "Saving…" : initialValue ? "Save changes" : "Create session"}
        </button>
      </div>
    </form>
  );
}

function SessionModal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  return (
    <Modal title={title} onClose={onClose}>
      {children}
    </Modal>
  );
}

function DelayDialog({
  session,
  onClose,
  onSubmit,
}: {
  session: ManagerSession;
  onClose: () => void;
  onSubmit: (minutes: number, reason: string) => Promise<void>;
}) {
  const [minutes, setMinutes] = useState("15");
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const parsedMinutes = Number(minutes);
    if (!Number.isInteger(parsedMinutes) || parsedMinutes < 5 || parsedMinutes > 240) {
      setError("Delay must be between 5 and 240 minutes.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onSubmit(parsedMinutes, reason.trim());
    } catch (submitError) {
      setError(messageFrom(submitError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Delay session for ${session.doctorName}`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <div>
          <label htmlFor="delay-minutes" className="mb-1 block text-sm font-medium text-slate-800">Additional delay (minutes)</label>
          <input
            id="delay-minutes"
            type="number"
            min={5}
            max={240}
            value={minutes}
            onChange={(event) => setMinutes(event.currentTarget.value)}
            required
            className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
          />
        </div>
        <div>
          <label htmlFor="delay-reason" className="mb-1 block text-sm font-medium text-slate-800">Reason (optional)</label>
          <textarea
            id="delay-reason"
            maxLength={255}
            rows={3}
            value={reason}
            onChange={(event) => setReason(event.currentTarget.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
          />
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium">Cancel</button>
          <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-teal-700 px-4 font-semibold text-white disabled:opacity-60">
            {busy ? "Applying…" : "Apply delay"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

function ConfirmDialog({
  session,
  onClose,
  onConfirm,
}: {
  session: ManagerSession;
  onClose: () => void;
  onConfirm: (reason: string) => Promise<void>;
}) {
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (reason.trim().length < 3) {
      setError("Enter a cancellation reason of at least 3 characters.");
      return;
    }
    setBusy(true);
    setError(null);
    try {
      await onConfirm(reason.trim());
    } catch (confirmError) {
      setError(messageFrom(confirmError));
    } finally {
      setBusy(false);
    }
  }

  return (
    <Modal title={`Cancel session for ${session.doctorName}?`} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4">
        <p className="rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-950">
          Booked and arrived appointments will be cancelled. Paid appointments remain paid and are refunded at the counter.
        </p>
        <div>
          <label htmlFor="cancel-reason" className="mb-1 block text-sm font-medium text-slate-800">
            Cancellation reason <span aria-hidden="true">*</span>
          </label>
          <textarea
            id="cancel-reason"
            minLength={3}
            maxLength={255}
            rows={3}
            required
            value={reason}
            onChange={(event) => setReason(event.currentTarget.value)}
            className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
          />
        </div>
        {error && <p role="alert" className="text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-3">
          <button type="button" onClick={onClose} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium">Keep session</button>
          <button type="submit" disabled={busy} className="min-h-11 rounded-lg bg-red-700 px-4 font-semibold text-white disabled:opacity-60">
            {busy ? "Cancelling…" : "Confirm cancellation"}
          </button>
        </div>
      </form>
    </Modal>
  );
}

type OptionResult = {
  attempt: number;
  doctors?: DoctorOption[];
  rooms?: RoomOption[];
  error?: string;
};

type SessionResult = {
  key: string;
  page?: PageResponse<ManagerSession>;
  error?: string;
};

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

function parseSessionStatus(value: string): "" | SessionStatus {
  switch (value) {
    case "SCHEDULED":
    case "OPEN":
    case "IN_PROGRESS":
    case "COMPLETED":
    case "CANCELLED":
      return value;
    default:
      return "";
  }
}

/** Manages session filters, list actions, and the create/edit/delay/cancel dialogs. */
export function SessionConsole() {
  const [optionsAttempt, setOptionsAttempt] = useState(0);
  const [options, setOptions] = useState<OptionResult>({ attempt: -1 });
  const [date, setDate] = useState("");
  const [doctorId, setDoctorId] = useState("");
  const [roomId, setRoomId] = useState("");
  const [status, setStatus] = useState<"" | SessionStatus>("");
  const [page, setPage] = useState(0);
  const [refresh, setRefresh] = useState(0);
  const [sessions, setSessions] = useState<SessionResult>({ key: "" });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<ManagerSession | undefined>();
  const [delayTarget, setDelayTarget] = useState<ManagerSession | null>(null);
  const [cancelTarget, setCancelTarget] = useState<ManagerSession | null>(null);
  const [actionError, setActionError] = useState<string | null>(null);
  const [busySessionId, setBusySessionId] = useState<number | null>(null);
  const size = 100;

  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (date) params.set("date", date);
  if (doctorId) params.set("doctorId", doctorId);
  if (status) params.set("status", status);
  const query = params.toString();
  const requestKey = `${query}|${refresh}`;

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<DoctorOption[] | { content: DoctorOption[] }>("/manager/doctors?page=0&size=100"),
      api.get<RoomOption[] | { content: RoomOption[] }>("/manager/rooms"),
    ])
      .then(([doctorsResponse, roomsResponse]) => {
        if (active) {
          setOptions({
            attempt: optionsAttempt,
            doctors: asItems(doctorsResponse),
            rooms: asItems(roomsResponse),
          });
        }
      })
      .catch((error: unknown) => {
        if (active) setOptions({ attempt: optionsAttempt, error: messageFrom(error) });
      });
    return () => { active = false; };
  }, [optionsAttempt]);

  useEffect(() => {
    let active = true;
    api.get<PageResponse<ManagerSession>>(`/manager/sessions?${query}`)
      .then((response) => {
        if (active) setSessions({ key: requestKey, page: response });
      })
      .catch((error: unknown) => {
        if (active) setSessions({ key: requestKey, error: messageFrom(error) });
      });
    return () => { active = false; };
  }, [query, requestKey]);

  const optionsLoading = options.attempt !== optionsAttempt;
  const doctors = options.attempt === optionsAttempt ? options.doctors ?? [] : [];
  const rooms = options.attempt === optionsAttempt ? options.rooms ?? [] : [];
  const optionsError = options.attempt === optionsAttempt ? options.error : undefined;
  const hasActiveDoctors = doctors.some((doctor) => doctor.active !== false);
  const loading = sessions.key !== requestKey;
  const pageData = sessions.key === requestKey ? sessions.page : undefined;
  const listError = sessions.key === requestKey ? sessions.error : undefined;
  const visibleSessions = pageData
    ? pageData.content.filter((session) => !roomId || String(session.roomId ?? "") === roomId)
    : [];

  function refreshSessions(resetPage = false) {
    if (resetPage) setPage(0);
    setRefresh((value) => value + 1);
  }

  function openForm(session?: ManagerSession) {
    setEditing(session);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(undefined);
  }

  async function openSession(session: ManagerSession) {
    setBusySessionId(session.id);
    setActionError(null);
    try {
      await api.post(`/manager/sessions/${session.id}/open`);
      refreshSessions();
    } catch (error) {
      setActionError(messageFrom(error));
    } finally {
      setBusySessionId(null);
    }
  }

  async function delaySession(sessionId: number, minutes: number, reason: string) {
    await api.post(`/manager/sessions/${sessionId}/delay`, { minutes, reason });
    setDelayTarget(null);
    refreshSessions();
  }

  async function cancelSession(sessionId: number, reason: string) {
    await api.post(`/manager/sessions/${sessionId}/cancel`, { reason });
    setCancelTarget(null);
    refreshSessions();
  }

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">Manager</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Sessions</h1>
          <p className="mt-2 text-slate-600">Schedule and manage clinic sessions.</p>
        </div>
        <button
          type="button"
          disabled={optionsLoading || Boolean(optionsError) || !hasActiveDoctors}
          onClick={() => openForm()}
          className="min-h-11 rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
        >
          + New session
        </button>
      </header>

      {!optionsLoading && !optionsError && !hasActiveDoctors && (
        <p role="alert" className="mb-5 rounded-lg border border-amber-200 bg-amber-50 p-4 text-amber-950">
          Add an active doctor profile before creating a session.
        </p>
      )}
      {optionsError && (
        <div className="mb-5">
          <ErrorState message={optionsError} onRetry={() => setOptionsAttempt((value) => value + 1)} />
        </div>
      )}
      {!optionsLoading && !optionsError && (
        <section aria-label="Session filters" className="mb-6 grid gap-4 rounded-xl border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <label htmlFor="filter-doctor" className="mb-1 block text-sm font-medium text-slate-800">Doctor</label>
            <select id="filter-doctor" value={doctorId} onChange={(event) => { setDoctorId(event.currentTarget.value); setPage(0); }} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3">
              <option value="">All doctors</option>
              {doctors.map((doctor) => <option key={doctor.id} value={doctor.id}>{doctor.fullName}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="filter-room" className="mb-1 block text-sm font-medium text-slate-800">Room</label>
            <select id="filter-room" value={roomId} onChange={(event) => setRoomId(event.currentTarget.value)} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3">
              <option value="">All rooms</option>
              {rooms.map((room) => <option key={room.id} value={room.id}>{room.code} — {room.name}</option>)}
            </select>
          </div>
          <div>
            <label htmlFor="filter-status" className="mb-1 block text-sm font-medium text-slate-800">Status</label>
            <select id="filter-status" value={status} onChange={(event) => { setStatus(parseSessionStatus(event.currentTarget.value)); setPage(0); }} className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3">
              <option value="">All statuses</option>
              <option value="SCHEDULED">Scheduled</option>
              <option value="OPEN">Open</option>
              <option value="IN_PROGRESS">In progress</option>
              <option value="COMPLETED">Completed</option>
              <option value="CANCELLED">Cancelled</option>
            </select>
          </div>
          <div>
            <label htmlFor="filter-date" className="mb-1 block text-sm font-medium text-slate-800">Date</label>
            <input id="filter-date" type="date" value={date} onChange={(event) => { setDate(event.currentTarget.value); setPage(0); }} className="min-h-11 w-full rounded-lg border border-slate-300 px-3" />
          </div>
        </section>
      )}

      {actionError && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-red-900">{actionError}</p>}
      {loading ? (
        <LoadingState message="Loading sessions…" />
      ) : listError ? (
        <ErrorState message={listError} onRetry={() => refreshSessions()} />
      ) : pageData ? (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  {["Doctor", "Type", "Room / location", "Date and time", "Delay", "Status", "Issued / max", "Actions"].map((heading) => (
                    <th key={heading} scope="col" className="whitespace-nowrap px-4 py-3 font-semibold">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {visibleSessions.length === 0 ? (
                  <tr>
                    <td colSpan={8} className="px-4 py-8 text-center text-slate-600">
                      {roomId && pageData.content.length > 0
                        ? "No sessions for this room on this page."
                        : "No sessions match these filters."}
                    </td>
                  </tr>
                ) : visibleSessions.map((session) => (
                  <tr key={session.id} className="align-top">
                    <td className="whitespace-nowrap px-4 py-3 font-medium text-slate-900">{session.doctorName}</td>
                    <td className="px-4 py-3">{session.sessionType === "ONLINE" ? "Online" : "Physical"}</td>
                    <td className="px-4 py-3">{session.sessionType === "ONLINE" ? "Online" : session.roomName ?? "—"}</td>
                    <td className="whitespace-nowrap px-4 py-3">
                      <div>{formatSessionDate(session.sessionDate)}</div>
                      <div className="mt-1 text-slate-600">{formatSessionTime(session.startTime)} – {formatSessionTime(session.endTime)}</div>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{session.delayMinutes > 0 ? `${session.delayMinutes} min` : "—"}</td>
                    <td className="px-4 py-3">
                      <span className={`whitespace-nowrap rounded-full px-2.5 py-1 text-xs font-semibold ${statusClasses[session.status]}`}>
                        {statusLabel(session.status)}
                      </span>
                    </td>
                    <td className="whitespace-nowrap px-4 py-3">{session.lastIssuedNumber} / {session.maxPatients}</td>
                    <td className="px-4 py-3">
                      <div className="flex min-w-44 flex-wrap gap-2">
                        {(session.status === "SCHEDULED" || session.status === "OPEN") && (
                          <button type="button" onClick={() => openForm(session)} className="min-h-9 rounded-lg border border-slate-300 px-3 font-medium hover:bg-slate-50">
                            Edit
                          </button>
                        )}
                        {session.status === "SCHEDULED" && (
                          <button type="button" disabled={busySessionId === session.id} onClick={() => void openSession(session)} className="min-h-9 rounded-lg border border-slate-300 px-3 font-medium hover:bg-slate-50 disabled:opacity-60">
                            Open
                          </button>
                        )}
                        {(session.status === "SCHEDULED" || session.status === "OPEN" || session.status === "IN_PROGRESS") && (
                          <button type="button" onClick={() => setDelayTarget(session)} className="min-h-9 rounded-lg border border-slate-300 px-3 font-medium hover:bg-slate-50">
                            Delay
                          </button>
                        )}
                        {(session.status === "SCHEDULED" || session.status === "OPEN") && (
                          <button type="button" onClick={() => setCancelTarget(session)} className="min-h-9 rounded-lg border border-red-200 px-3 font-medium text-red-800 hover:bg-red-50">
                            Cancel
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {pageData.totalPages > 1 && (
            <nav aria-label="Session pages" className="mt-6 flex items-center justify-center gap-4">
              <button type="button" disabled={pageData.page <= 0} onClick={() => setPage((value) => Math.max(0, value - 1))} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium disabled:opacity-50">
                Previous
              </button>
              <span aria-live="polite" className="text-sm text-slate-700">Page {pageData.page + 1} of {pageData.totalPages}</span>
              <button type="button" disabled={pageData.page + 1 >= pageData.totalPages} onClick={() => setPage((value) => Math.min(pageData.totalPages - 1, value + 1))} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium disabled:opacity-50">
                Next
              </button>
            </nav>
          )}
        </>
      ) : (
        <LoadingState message="Loading sessions…" />
      )}

      {formOpen && (
        <SessionModal title={editing ? "Edit session" : "New session"} onClose={closeForm}>
          <SessionForm
            key={editing?.id ?? "new"}
            doctors={doctors}
            rooms={rooms}
            initialValue={editing}
            onCancel={closeForm}
            onSaved={() => { closeForm(); refreshSessions(true); }}
          />
        </SessionModal>
      )}
      {delayTarget && (
        <DelayDialog
          session={delayTarget}
          onClose={() => setDelayTarget(null)}
          onSubmit={(minutes, reason) => delaySession(delayTarget.id, minutes, reason)}
        />
      )}
      {cancelTarget && (
        <ConfirmDialog
          session={cancelTarget}
          onClose={() => setCancelTarget(null)}
          onConfirm={(reason) => cancelSession(cancelTarget.id, reason)}
        />
      )}
      {optionsLoading && <div className="sr-only"><LoadingState message="Loading doctors and rooms…" /></div>}
    </main>
  );
}
