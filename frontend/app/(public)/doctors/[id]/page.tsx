import Link from "next/link";
import { Suspense } from "react";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { formatDate, formatLkr, formatTime } from "@/lib/format";
import { readSessionToken, serverApi } from "@/lib/server-api";

type Doctor = {
  id: number;
  fullName: string;
  specialisationName: string;
  qualifications: string;
  slmcRegNo: string | null;
  fee: number;
  bio: string;
  averageRating: number | null;
  ratingCount: number;
  roomName: string | null;
  sampleWeekdays: number[];
  sampleStartTime: string;
};

type SessionSlot = {
  id: number;
  doctorId: number;
  sessionDate: string;
  startTime: string;
  endTime: string;
  sessionType: string;
  status: string;
  roomName: string | null;
  bookingOpen: boolean;
};

const SAMPLE_DOCTORS: Doctor[] = [
  {
    id: 101,
    fullName: "Dr. Amara Perera",
    specialisationName: "Cardiology",
    qualifications: "MBBS, MD (Cardiology)",
    slmcRegNo: "SLMC-SAMPLE-101",
    fee: 3500,
    bio: "Dr. Perera provides adult heart health consultations and preventive care. Her approach focuses on clear guidance and practical steps to support long-term wellbeing.",
    averageRating: 4.8,
    ratingCount: 42,
    roomName: "Clinic Room 2",
    sampleWeekdays: [1, 4],
    sampleStartTime: "09:00",
  },
  {
    id: 102,
    fullName: "Dr. Nimal Fernando",
    specialisationName: "Dermatology",
    qualifications: "MBBS, MD (Dermatology)",
    slmcRegNo: "SLMC-SAMPLE-102",
    fee: 2500,
    bio: "Dr. Fernando supports patients with a range of skin and hair conditions, with an emphasis on comfortable, individual care.",
    averageRating: 4.7,
    ratingCount: 36,
    roomName: "Clinic Room 5",
    sampleWeekdays: [2, 5],
    sampleStartTime: "10:00",
  },
  {
    id: 103,
    fullName: "Dr. Kavindi Silva",
    specialisationName: "Paediatrics",
    qualifications: "MBBS, DCH",
    slmcRegNo: "SLMC-SAMPLE-103",
    fee: 3000,
    bio: "Dr. Silva offers general paediatric consultations and child wellness visits in a welcoming setting.",
    averageRating: 4.9,
    ratingCount: 51,
    roomName: "Clinic Room 1",
    sampleWeekdays: [3, 6],
    sampleStartTime: "08:30",
  },
];

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null;
}

function extractRows(value: unknown): unknown[] {
  if (Array.isArray(value)) return value;
  if (isRecord(value) && Array.isArray(value.content)) return value.content;
  return [];
}

function toNumber(value: unknown): number | null {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function toDoctor(value: unknown): Doctor | null {
  if (!isRecord(value)) return null;
  const id = toNumber(value.id);
  const fullName =
    typeof value.fullName === "string"
      ? value.fullName
      : typeof value.name === "string"
        ? value.name
        : null;
  if (id === null || !fullName) return null;

  const specialisation = isRecord(value.specialisation)
    ? value.specialisation
    : isRecord(value.specialization)
      ? value.specialization
      : null;
  const fee = Number(value.fee);
  const averageRating = toNumber(value.averageRating);
  const ratingCount = toNumber(value.ratingCount);
  return {
    id,
    fullName,
    specialisationName:
      (typeof value.specialisationName === "string" &&
      value.specialisationName) ||
      (typeof specialisation?.name === "string" && specialisation.name) ||
      "Medical care",
    qualifications:
      typeof value.qualifications === "string" ? value.qualifications : "",
    slmcRegNo: typeof value.slmcRegNo === "string" ? value.slmcRegNo : null,
    fee: Number.isFinite(fee) && fee >= 0 ? fee : 0,
    bio: typeof value.bio === "string" ? value.bio : "",
    averageRating,
    ratingCount:
      ratingCount !== null && ratingCount >= 0 ? ratingCount : 0,
    roomName:
      typeof value.roomName === "string" && value.roomName
        ? value.roomName
        : null,
    sampleWeekdays: [],
    sampleStartTime: "09:00",
  };
}

function toSession(value: unknown): SessionSlot | null {
  if (!isRecord(value)) return null;
  const id = toNumber(value.id);
  const doctor = isRecord(value.doctor) ? value.doctor : null;
  const doctorId = toNumber(value.doctorId ?? doctor?.id);
  const sessionDate =
    typeof value.sessionDate === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(value.sessionDate)
      ? value.sessionDate
      : null;
  const startTime =
    typeof value.startTime === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value.startTime)
      ? value.startTime
      : null;
  if (
    id === null ||
    doctorId === null ||
    sessionDate === null ||
    startTime === null ||
    typeof value.status !== "string"
  ) {
    return null;
  }
  const room = isRecord(value.room) ? value.room : null;
  const endTime =
    typeof value.endTime === "string" &&
    /^([01]\d|2[0-3]):[0-5]\d$/.test(value.endTime)
      ? value.endTime
      : "";
  return {
    id,
    doctorId,
    sessionDate,
    startTime,
    endTime,
    sessionType:
      typeof value.sessionType === "string" ? value.sessionType : "PHYSICAL",
    status: value.status,
    roomName:
      (typeof value.roomName === "string" && value.roomName) ||
      (typeof room?.name === "string" && room.name) ||
      null,
    bookingOpen: value.bookingOpen === true,
  };
}

function getColomboToday(): string {
  const parts = new Intl.DateTimeFormat("en-CA", {
    day: "2-digit",
    month: "2-digit",
    timeZone: "Asia/Colombo",
    year: "numeric",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

function addDays(value: string, days: number): string {
  const date = new Date(`${value}T00:00:00Z`);
  date.setUTCDate(date.getUTCDate() + days);
  return date.toISOString().slice(0, 10);
}

function getSampleSessions(doctor: Doctor): SessionSlot[] {
  const today = getColomboToday();
  const todayWeekday = new Date(`${today}T00:00:00Z`).getUTCDay();
  const sessions: SessionSlot[] = [];

  for (let offset = 0; offset < 21 && sessions.length < 4; offset += 1) {
    const date = addDays(today, offset);
    const weekday = (todayWeekday + offset) % 7;
    if (!doctor.sampleWeekdays.includes(weekday)) continue;
    sessions.push({
      id: doctor.id * 100 + sessions.length,
      doctorId: doctor.id,
      sessionDate: date,
      startTime: doctor.sampleStartTime,
      endTime: "12:00",
      sessionType: "PHYSICAL",
      status: "OPEN",
      roomName: doctor.roomName,
      bookingOpen: true,
    });
  }
  return sessions;
}

async function loadDoctor(id: number): Promise<{
  doctor: Doctor | null;
  isSample: boolean;
}> {
  try {
    const response = await serverApi<unknown>(
      `/public/doctors/${encodeURIComponent(String(id))}`,
      { auth: false, cache: "no-store" },
    );
    const doctor = toDoctor(response);
    if (doctor) return { doctor, isSample: false };
  } catch {
    // Use the fictional sample profile when the public catalogue is offline.
  }
  return {
    doctor: SAMPLE_DOCTORS.find((sample) => sample.id === id) ?? null,
    isSample: true,
  };
}

async function loadSessions(doctorId: number): Promise<{
  sessions: SessionSlot[];
  isSample: boolean;
}> {
  const params = new URLSearchParams({
    doctorId: String(doctorId),
    page: "0",
    size: "100",
  });
  try {
    const response = await serverApi<unknown>(
      `/public/sessions?${params.toString()}`,
      { auth: false, cache: "no-store" },
    );
    const sessions = extractRows(response)
      .map(toSession)
      .filter(
        (item): item is SessionSlot =>
          item !== null &&
          item.doctorId === doctorId &&
          item.status !== "CANCELLED" &&
          item.status !== "COMPLETED",
      );
    if (sessions.length > 0) return { sessions, isSample: false };
  } catch {
    // Generate a clearly-labelled weekly sample schedule below.
  }
  const sampleDoctor = SAMPLE_DOCTORS.find((sample) => sample.id === doctorId);
  return {
    sessions: sampleDoctor ? getSampleSessions(sampleDoctor) : [],
    isSample: true,
  };
}

function DoctorDetailFallback() {
  return (
    <section
      aria-busy="true"
      className="mx-auto max-w-5xl px-4 py-10 text-sm text-slate-600 sm:px-6 lg:px-8"
    >
      Loading doctor profile…
    </section>
  );
}

export default function DoctorDetailPage({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  return (
    <Suspense fallback={<DoctorDetailFallback />}>
      <DoctorDetail params={params} />
    </Suspense>
  );
}

async function DoctorDetail({
  params,
}: {
  params: Promise<{ id: string }>;
}) {
  const { id: rawId } = await params;
  const parsedId = Number(rawId);
  if (!Number.isSafeInteger(parsedId) || parsedId < 1) {
    return <DoctorNotFound />;
  }

  const [{ doctor, isSample: profileIsSample }, sessionToken] =
    await Promise.all([loadDoctor(parsedId), readSessionToken()]);
  if (!doctor) return <DoctorNotFound />;

  const { sessions, isSample: sessionsAreSample } =
    await loadSessions(doctor.id);
  const upcomingSessions = sessions
    .filter((session) => session.sessionDate >= getColomboToday())
    .sort((left, right) =>
      `${left.sessionDate}T${left.startTime}`.localeCompare(
        `${right.sessionDate}T${right.startTime}`,
      ),
    );
  const bookingPath = `/appointments/new?doctorId=${encodeURIComponent(String(doctor.id))}`;
  const bookingHref = sessionToken
    ? bookingPath
    : `/login?next=${encodeURIComponent(bookingPath)}`;

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <Link
        href="/doctors"
        className="text-sm font-semibold text-blue-800 hover:text-blue-950"
      >
        <span aria-hidden="true">←</span> All doctors
      </Link>
      {(profileIsSample || sessionsAreSample) && (
        <Alert variant="info" className="mt-5">
          {profileIsSample
            ? "Showing a sample doctor profile because live profile data is unavailable."
            : "Showing a sample weekly schedule because live session data is unavailable."}
        </Alert>
      )}

      <Card className="mt-5">
        <div className="flex flex-col gap-6 sm:flex-row sm:items-start sm:justify-between">
          <div className="flex items-start gap-4">
            <span
              aria-hidden="true"
              className="flex size-14 shrink-0 items-center justify-center rounded-full bg-blue-100 text-xl font-bold text-blue-900"
            >
              {doctor.fullName
                .replace(/^Dr\.\s*/i, "")
                .split(/\s+/)
                .map((part) => part[0])
                .slice(0, 2)
                .join("")}
            </span>
            <div>
              <p className="text-sm font-semibold text-blue-800">
                {doctor.specialisationName}
              </p>
              <h1 className="mt-1 text-2xl font-bold text-slate-900 sm:text-3xl">
                {doctor.fullName}
              </h1>
              <p className="mt-2 text-sm text-slate-600">
                {doctor.qualifications || "Qualified medical practitioner"}
              </p>
            </div>
          </div>
          <div className="shrink-0 sm:text-right">
            <p className="text-sm text-slate-600">Consultation fee</p>
            <p className="mt-1 text-xl font-bold text-slate-900">
              {formatLkr(doctor.fee)}
            </p>
            <Link
              href={bookingHref}
              className="mt-4 inline-flex min-h-10 items-center justify-center rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              {sessionToken ? "Book appointment" : "Login to book"}
            </Link>
          </div>
        </div>

        <div className="mt-7 grid gap-4 border-t border-slate-100 pt-6 sm:grid-cols-2">
          {doctor.averageRating !== null && doctor.ratingCount > 0 && (
            <div>
              <p className="text-sm font-medium text-slate-500">Patient rating</p>
              <p className="mt-1 font-semibold text-slate-900">
                {doctor.averageRating.toFixed(1)} / 5{" "}
                <span className="font-normal text-slate-600">
                  ({doctor.ratingCount} reviews)
                </span>
              </p>
            </div>
          )}
          {doctor.slmcRegNo && (
            <div>
              <p className="text-sm font-medium text-slate-500">
                SLMC registration
              </p>
              <p className="mt-1 font-semibold text-slate-900">
                {doctor.slmcRegNo}
              </p>
            </div>
          )}
          <div>
            <p className="text-sm font-medium text-slate-500">Clinic location</p>
            <p className="mt-1 font-semibold text-slate-900">
              Lanka Care Hospital, Colombo
              {doctor.roomName ? ` · ${doctor.roomName}` : ""}
            </p>
          </div>
        </div>

        <section className="mt-7 border-t border-slate-100 pt-6">
          <h2 className="text-lg font-semibold text-slate-900">About</h2>
          <p className="mt-2 whitespace-pre-line text-sm leading-7 text-slate-700">
            {doctor.bio || "Profile information will be updated soon."}
          </p>
        </section>
      </Card>

      <section className="mt-8">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-sm font-semibold text-blue-800">
              {sessionsAreSample ? "Sample weekly schedule" : "Clinic availability"}
            </p>
            <h2 className="mt-1 text-xl font-bold text-slate-900">
              Upcoming session slots
            </h2>
          </div>
          <p className="text-sm text-slate-600">
            Session times are shown in Sri Lanka time.
          </p>
        </div>
        {upcomingSessions.length === 0 ? (
          <Card className="mt-4">
            <p className="text-sm text-slate-600">
              No upcoming sessions are currently listed. Please check again
              later or contact the hospital.
            </p>
          </Card>
        ) : (
          <ul className="mt-4 grid gap-3 sm:grid-cols-2">
            {upcomingSessions.map((session) => (
              <li key={`${session.id}-${session.sessionDate}`}>
                <Card className="flex h-full flex-col justify-between gap-4">
                  <div>
                    <p className="font-semibold text-slate-900">
                      {formatDate(session.sessionDate)}
                    </p>
                    <p className="mt-1 text-sm text-slate-700">
                      {formatTime(session.startTime)}
                      {session.endTime ? `–${formatTime(session.endTime)}` : ""}
                      {" · "}
                      {session.sessionType === "ONLINE"
                        ? "Online consultation"
                        : session.roomName ?? "In-clinic session"}
                    </p>
                  </div>
                  <Link
                    href={bookingHref}
                    className="text-sm font-semibold text-blue-800 hover:text-blue-950"
                  >
                    {session.bookingOpen
                      ? sessionToken
                        ? "Book this session"
                        : "Login to book this session"
                      : "View booking options"}
                  </Link>
                </Card>
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}

function DoctorNotFound() {
  return (
    <div className="mx-auto max-w-3xl px-4 py-16 sm:px-6">
      <Card>
        <h1 className="text-xl font-semibold text-slate-900">
          Doctor profile unavailable
        </h1>
        <p className="mt-2 text-sm text-slate-600">
          We could not load this profile. Browse the directory to find another
          doctor.
        </p>
        <Link
          href="/doctors"
          className="mt-5 inline-flex min-h-10 items-center rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
        >
          Browse doctors
        </Link>
      </Card>
    </div>
  );
}
