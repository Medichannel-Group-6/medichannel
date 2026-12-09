import Link from "next/link";
import { formatDate, formatLkr, formatTime } from "@/lib/format";
import type { PublicSession, SessionStatus } from "@/lib/types/catalogue";

type SessionCardProps = {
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

/** Shows a session summary linking to its detail and booking information. */
export function SessionCard({ session }: SessionCardProps) {
  return (
    <article className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="text-lg font-semibold text-slate-900">{formatDate(session.sessionDate)}</h3>
          <p className="mt-1 text-sm text-slate-600">
            {formatTime(session.startTime)} – {formatTime(session.endTime)}
          </p>
        </div>
        <span className={`rounded-full px-3 py-1 text-xs font-semibold ${statusClasses[session.status]}`}>
          {statusLabel(session.status)}
        </span>
      </div>
      <dl className="mt-4 grid grid-cols-[auto_1fr] gap-x-3 gap-y-2 text-sm">
        <dt className="text-slate-500">Type</dt>
        <dd className="font-medium text-slate-800">
          {session.sessionType === "ONLINE" ? "Online" : "Physical"}
        </dd>
        <dt className="text-slate-500">Location</dt>
        <dd className="font-medium text-slate-800">
          {session.sessionType === "ONLINE" ? "Online" : session.roomName ?? "Room details unavailable"}
        </dd>
        <dt className="text-slate-500">Fee</dt>
        <dd className="font-medium text-slate-800">{formatLkr(session.fee)}</dd>
        <dt className="text-slate-500">Numbers left</dt>
        <dd className="font-medium text-slate-800">{session.numbersLeft}</dd>
      </dl>
      <Link
        href={`/sessions/${session.id}`}
        className="mt-auto inline-flex min-h-11 items-center pt-4 font-semibold text-teal-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
      >
        View session
      </Link>
    </article>
  );
}
