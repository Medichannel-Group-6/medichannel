import Link from "next/link";
import { formatDate, formatDateTime, formatLkr, formatTime } from "@/lib/format";
import type { PublicSession, SessionStatus } from "@/lib/types/catalogue";
import { NumbersLeft } from "@/components/session/NumbersLeft";

type SessionInfoProps = {
  session: PublicSession;
};

const statusClasses: Record<SessionStatus, string> = {
  SCHEDULED: "bg-slate-100 text-slate-800",
  OPEN: "bg-emerald-100 text-emerald-900",
  IN_PROGRESS: "bg-blue-100 text-blue-900",
  COMPLETED: "bg-slate-100 text-slate-700",
  CANCELLED: "bg-red-100 text-red-900",
};

function statusLabel(status: SessionStatus): string {
  return status
    .split("_")
    .map((part) => part.charAt(0) + part.slice(1).toLowerCase())
    .join(" ");
}

/** Presents session details, availability, and the appropriate booking action. */
export function SessionInfo({ session }: SessionInfoProps) {
  const bookingReason =
    session.status === "CANCELLED"
      ? "Booking is unavailable because this session has been cancelled."
      : session.numbersLeft <= 0
        ? "This session is full; no appointment numbers are left."
        : !session.bookingOpen
          ? "Booking is closed for this session."
          : null;

  return (
    <div className="space-y-6">
      {session.status === "CANCELLED" && (
        <div role="alert" className="rounded-xl border border-red-300 bg-red-50 p-4 text-red-900">
          <p className="font-semibold">This session has been cancelled.</p>
        </div>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <span className={`rounded-full px-3 py-1 text-sm font-semibold ${statusClasses[session.status]}`}>
          {statusLabel(session.status)}
        </span>
        {session.delayMinutes > 0 && (
          <p role="status" className="rounded-lg bg-amber-50 px-3 py-2 text-sm font-medium text-amber-900">
            This session is delayed by {session.delayMinutes} minutes.
          </p>
        )}
      </div>

      <dl className="grid gap-4 rounded-xl border border-slate-200 bg-white p-5 sm:grid-cols-2">
        <div>
          <dt className="text-sm text-slate-500">Date</dt>
          <dd className="mt-1 font-medium text-slate-900">{formatDate(session.sessionDate)}</dd>
        </div>
        <div>
          <dt className="text-sm text-slate-500">Time</dt>
          <dd className="mt-1 font-medium text-slate-900">
            {formatTime(session.startTime)} – {formatTime(session.endTime)}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-slate-500">Session type</dt>
          <dd className="mt-1 font-medium text-slate-900">
            {session.sessionType === "ONLINE" ? "Online" : "Physical"}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-slate-500">Room</dt>
          <dd className="mt-1 font-medium text-slate-900">
            {session.sessionType === "ONLINE" ? "Online" : session.roomName ?? "Room details unavailable"}
          </dd>
        </div>
        <div>
          <dt className="text-sm text-slate-500">Fee</dt>
          <dd className="mt-1 font-medium text-slate-900">{formatLkr(session.fee)}</dd>
        </div>
        <div>
          <dt className="text-sm text-slate-500">Next estimated time</dt>
          <dd className="mt-1 font-medium text-slate-900">
            {session.nextEstimatedTime ? formatTime(session.nextEstimatedTime) : "Not available"}
          </dd>
        </div>
        <div className="sm:col-span-2">
          <dt className="text-sm text-slate-500">Booking closes at</dt>
          <dd className="mt-1 font-medium text-slate-900">{formatDateTime(session.bookingClosesAt)}</dd>
        </div>
      </dl>

      <div className="grid gap-4 sm:grid-cols-[1fr_auto] sm:items-center">
        <NumbersLeft value={session.numbersLeft} />
        <div className="sm:min-w-52">
          {bookingReason ? (
            <>
              <button
                type="button"
                disabled
                aria-describedby="booking-disabled-reason"
                className="min-h-11 w-full cursor-not-allowed rounded-lg bg-slate-200 px-5 font-semibold text-slate-600"
              >
                Book appointment
              </button>
              <p id="booking-disabled-reason" className="mt-2 text-sm text-slate-600">
                {bookingReason}
              </p>
            </>
          ) : (
            <Link
              href={`/patient/book/${session.id}`}
              className="inline-flex min-h-11 w-full items-center justify-center rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              Book appointment
            </Link>
          )}
        </div>
      </div>

      <p className="text-sm text-slate-600">
        Doctor:{" "}
        <Link
          href={`/doctors/${session.doctorId}`}
          className="font-semibold text-teal-800 underline-offset-4 hover:underline"
        >
          {session.doctorName}
        </Link>
      </p>
    </div>
  );
}
