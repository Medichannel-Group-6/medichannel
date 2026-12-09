import Link from "next/link";
import { Suspense } from "react";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { formatDate, formatLkr, formatTime } from "@/lib/format";
import { readSessionToken, serverApi } from "@/lib/server-api";

type Specialisation = {
  id: number;
  name: string;
};

type Doctor = {
  id: number;
  fullName: string;
  specialisationId: number | null;
  specialisationName: string;
  qualifications: string;
  bio: string;
  fee: number;
  roomName: string | null;
  nextAvailableSlot: string | null;
  availableWeekdays: number[];
  availableTypes: string[];
};

type SessionSlot = {
  doctorId: number;
  sessionDate: string;
  startTime: string;
  sessionType: string;
  status: string;
  roomName: string | null;
};

type SearchParams = {
  q?: string;
  name?: string;
  spec?: string;
  date?: string;
  type?: string;
};

const SAMPLE_SPECIALISATIONS: Specialisation[] = [
  { id: 1, name: "Cardiology" },
  { id: 2, name: "Dermatology" },
  { id: 3, name: "General Medicine" },
  { id: 4, name: "Obstetrics & Gynaecology" },
  { id: 5, name: "Orthopaedics" },
  { id: 6, name: "Paediatrics" },
];

const SAMPLE_DOCTORS: Doctor[] = [
  {
    id: 101,
    fullName: "Dr. Amara Perera",
    specialisationId: 1,
    specialisationName: "Cardiology",
    qualifications: "MBBS, MD (Cardiology)",
    bio: "Provides adult heart health consultations and preventive care.",
    fee: 3500,
    roomName: "Clinic Room 2",
    nextAvailableSlot: null,
    availableWeekdays: [1, 4],
    availableTypes: ["PHYSICAL", "ONLINE"],
  },
  {
    id: 102,
    fullName: "Dr. Nimal Fernando",
    specialisationId: 2,
    specialisationName: "Dermatology",
    qualifications: "MBBS, MD (Dermatology)",
    bio: "Supports patients with a range of skin and hair conditions.",
    fee: 2500,
    roomName: "Clinic Room 5",
    nextAvailableSlot: null,
    availableWeekdays: [2, 5],
    availableTypes: ["PHYSICAL"],
  },
  {
    id: 103,
    fullName: "Dr. Kavindi Silva",
    specialisationId: 6,
    specialisationName: "Paediatrics",
    qualifications: "MBBS, DCH",
    bio: "Offers general paediatric consultations and child wellness visits.",
    fee: 3000,
    roomName: "Clinic Room 1",
    nextAvailableSlot: null,
    availableWeekdays: [3, 6],
    availableTypes: ["PHYSICAL", "ONLINE"],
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
  return Number.isSafeInteger(number) ? number : null;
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
  const specialisationId =
    toNumber(value.specialisationId ?? specialisation?.id) ?? null;
  const specialisationName =
    (typeof value.specialisationName === "string" &&
    value.specialisationName) ||
    (typeof specialisation?.name === "string" && specialisation.name) ||
    "Medical care";
  const fee = Number(value.fee);
  const nextAvailableSlot =
    typeof value.nextAvailableSlot === "string"
      ? value.nextAvailableSlot
      : null;

  return {
    id,
    fullName,
    specialisationId,
    specialisationName,
    qualifications:
      typeof value.qualifications === "string" ? value.qualifications : "",
    bio: typeof value.bio === "string" ? value.bio : "",
    fee: Number.isFinite(fee) && fee >= 0 ? fee : 0,
    roomName:
      typeof value.roomName === "string" && value.roomName
        ? value.roomName
        : null,
    nextAvailableSlot,
    availableWeekdays: [],
    availableTypes: [],
  };
}

function toSession(value: unknown): SessionSlot | null {
  if (!isRecord(value)) return null;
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
    doctorId === null ||
    sessionDate === null ||
    startTime === null ||
    typeof value.status !== "string"
  ) {
    return null;
  }
  const room = isRecord(value.room) ? value.room : null;
  return {
    doctorId,
    sessionDate,
    startTime,
    sessionType:
      typeof value.sessionType === "string" ? value.sessionType : "PHYSICAL",
    status: value.status,
    roomName:
      (typeof value.roomName === "string" && value.roomName) ||
      (typeof room?.name === "string" && room.name) ||
      null,
  };
}

function toSpecialisation(value: unknown): Specialisation | null {
  if (!isRecord(value)) return null;
  const id = toNumber(value.id);
  if (id === null || typeof value.name !== "string") return null;
  return { id, name: value.name };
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

function getNextSampleDate(weekdays: number[]): string {
  const today = getColomboToday();
  const date = new Date(`${today}T00:00:00Z`);
  const weekday = date.getUTCDay();
  const offset = Math.min(
    ...weekdays.map((day) => (day - weekday + 7) % 7),
  );
  date.setUTCDate(date.getUTCDate() + offset);
  return date.toISOString().slice(0, 10);
}

function filterSampleDoctors(
  doctors: Doctor[],
  query: string,
  spec: string,
  date: string,
  type: string,
): Doctor[] {
  const keyword = query.trim().toLowerCase();
  const requestedDay = date
    ? new Date(`${date}T00:00:00Z`).getUTCDay()
    : null;
  return doctors.filter((doctor) => {
    const matchesText =
      !keyword ||
      `${doctor.fullName} ${doctor.specialisationName} ${doctor.qualifications} ${doctor.bio}`
        .toLowerCase()
        .includes(keyword);
    const matchesSpecialisation =
      !spec ||
      String(doctor.specialisationId) === spec ||
      doctor.specialisationName.toLowerCase() === spec.toLowerCase();
    const matchesDate =
      requestedDay === null || doctor.availableWeekdays.includes(requestedDay);
    const matchesType =
      !type || doctor.availableTypes.includes(type.toUpperCase());
    return (
      matchesText && matchesSpecialisation && matchesDate && matchesType
    );
  });
}

async function loadSpecialisations(): Promise<{
  items: Specialisation[];
  isSample: boolean;
}> {
  try {
    const response = await serverApi<unknown>("/public/specialisations", {
      auth: false,
      cache: "no-store",
    });
    const items = extractRows(response)
      .map(toSpecialisation)
      .filter((item): item is Specialisation => item !== null);
    if (items.length > 0) return { items, isSample: false };
  } catch {
    // The local list keeps the filter usable without the catalogue API.
  }
  return { items: SAMPLE_SPECIALISATIONS, isSample: true };
}

async function loadDoctors(
  query: string,
  spec: string,
  date: string,
  type: string,
): Promise<{ items: Doctor[]; isSample: boolean }> {
  const params = new URLSearchParams({ page: "0", size: "100" });
  if (query) params.set("name", query);
  if (spec) params.set("specialisationId", spec);
  if (date) params.set("date", date);
  if (type) params.set("type", type);
  try {
    const response = await serverApi<unknown>(
      `/public/doctors?${params.toString()}`,
      { auth: false, cache: "no-store" },
    );
    const items = extractRows(response)
      .map(toDoctor)
      .filter((item): item is Doctor => item !== null);
    if (items.length > 0) {
      return {
        items: items.filter((doctor) =>
          filterSampleDoctors([doctor], query, spec, "", "").length > 0,
        ),
        isSample: false,
      };
    }
  } catch {
    // Search continues against sample profiles when the public API is offline.
  }
  return {
    items: filterSampleDoctors(SAMPLE_DOCTORS, query, spec, date, type),
    isSample: true,
  };
}

async function loadSessions(date: string, type: string): Promise<SessionSlot[]> {
  const params = new URLSearchParams({ page: "0", size: "100" });
  if (date) params.set("date", date);
  if (type) params.set("type", type);
  try {
    const response = await serverApi<unknown>(
      `/public/sessions?${params.toString()}`,
      { auth: false, cache: "no-store" },
    );
    return extractRows(response)
      .map(toSession)
      .filter((item): item is SessionSlot => item !== null);
  } catch {
    return [];
  }
}

function getNextSession(
  doctor: Doctor,
  sessions: SessionSlot[],
): SessionSlot | null {
  const today = getColomboToday();
  return (
    sessions
      .filter(
        (session) =>
          session.doctorId === doctor.id &&
          session.sessionDate >= today &&
          session.status !== "CANCELLED" &&
          session.status !== "COMPLETED",
      )
      .sort((left, right) =>
        `${left.sessionDate}T${left.startTime}`.localeCompare(
          `${right.sessionDate}T${right.startTime}`,
        ),
      )[0] ?? null
  );
}

function DirectoryFallback() {
  return (
    <section
      aria-busy="true"
      className="mx-auto max-w-7xl px-4 py-10 text-sm text-slate-600 sm:px-6 lg:px-8"
    >
      Loading doctor directory…
    </section>
  );
}

export default function DoctorsPage({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  return (
    <Suspense fallback={<DirectoryFallback />}>
      <DoctorsDirectory searchParams={searchParams} />
    </Suspense>
  );
}

async function DoctorsDirectory({
  searchParams,
}: {
  searchParams: Promise<SearchParams>;
}) {
  const params = await searchParams;
  const query = (params.q ?? params.name ?? "").trim();
  const spec = params.spec ?? "";
  const date =
    params.date && /^\d{4}-\d{2}-\d{2}$/.test(params.date)
      ? params.date
      : "";
  const type = params.type === "PHYSICAL" || params.type === "ONLINE"
    ? params.type
    : "";
  const [doctorResult, specialisationResult, sessions, sessionToken] =
    await Promise.all([
      loadDoctors(query, spec, date, type),
      loadSpecialisations(),
      loadSessions(date, type),
      readSessionToken(),
    ]);
  const doctors = doctorResult.items;
  const bookingPath = (doctorId: number) =>
    `/appointments/new?doctorId=${encodeURIComponent(String(doctorId))}`;

  return (
    <div className="mx-auto max-w-7xl px-4 py-10 sm:px-6 lg:px-8">
      <header className="max-w-3xl">
        <p className="text-sm font-semibold text-blue-800">Lanka Care Hospital</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          Find a doctor
        </h1>
        <p className="mt-3 text-slate-600">
          Search by doctor or specialisation, then check session availability.
        </p>
      </header>

      {(doctorResult.isSample || specialisationResult.isSample) && (
        <Alert variant="info" className="mt-6">
          The live directory is unavailable or has no listings. Sample doctor
          profiles are shown; search and filters apply to those examples.
        </Alert>
      )}

      <Card className="mt-6">
        <form action="/doctors" method="get">
          <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            <FormField label="Name or keyword">
              <Input
                type="search"
                name="q"
                defaultValue={query}
                placeholder="Doctor or care area"
              />
            </FormField>
            <FormField label="Specialisation">
              <Select name="spec" defaultValue={spec}>
                <option value="">All specialisations</option>
                {specialisationResult.items.map((specialisation) => (
                  <option
                    key={specialisation.id}
                    value={String(specialisation.id)}
                  >
                    {specialisation.name}
                  </option>
                ))}
              </Select>
            </FormField>
            <FormField label="Available on">
              <Input
                type="date"
                name="date"
                min={getColomboToday()}
                defaultValue={date}
              />
            </FormField>
            <FormField label="Visit type">
              <Select name="type" defaultValue={type}>
                <option value="">Any visit type</option>
                <option value="PHYSICAL">In clinic</option>
                <option value="ONLINE">Online</option>
              </Select>
            </FormField>
          </div>
          <div className="mt-4 flex flex-wrap gap-3">
            <button
              type="submit"
              className="min-h-10 rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
            >
              Apply filters
            </button>
            <Link
              href="/doctors"
              className="inline-flex min-h-10 items-center rounded-md px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
            >
              Clear filters
            </Link>
          </div>
        </form>
      </Card>

      <div className="mt-8 flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-xl font-semibold text-slate-900">
          Doctors and sessions
        </h2>
        <p className="text-sm text-slate-600">
          {doctors.length} {doctors.length === 1 ? "doctor" : "doctors"} found
        </p>
      </div>

      {doctors.length === 0 ? (
        <Card className="mt-4">
          <EmptyState
            icon="⌕"
            text="No doctors match these filters. Try another name, date, or specialisation."
            action={
              <Link
                href="/doctors"
                className="text-sm font-semibold text-blue-800 hover:text-blue-950"
              >
                Clear filters
              </Link>
            }
          />
        </Card>
      ) : (
        <div className="mt-4 grid gap-4 lg:grid-cols-2">
          {doctors.map((doctor) => {
            const nextSession = getNextSession(doctor, sessions);
            const roomName = nextSession?.roomName ?? doctor.roomName;
            const nextAvailable =
              (nextSession &&
                `${formatDate(nextSession.sessionDate)} · ${formatTime(nextSession.startTime)}`) ||
              doctor.nextAvailableSlot ||
              (doctorResult.isSample
                ? `${formatDate(getNextSampleDate(doctor.availableWeekdays))} · session times vary`
                : "See profile for upcoming sessions");
            const bookUrl = bookingPath(doctor.id);
            const bookHref = sessionToken
              ? bookUrl
              : `/login?next=${encodeURIComponent(bookUrl)}`;

            return (
              <Card key={doctor.id} className="flex flex-col">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <p className="text-sm font-medium text-blue-800">
                      {doctor.specialisationName}
                    </p>
                    <h3 className="mt-1 text-lg font-semibold text-slate-900">
                      <Link
                        href={`/doctors/${doctor.id}`}
                        className="hover:text-blue-800 focus-visible:outline-none focus-visible:underline"
                      >
                        {doctor.fullName}
                      </Link>
                    </h3>
                    {doctor.qualifications && (
                      <p className="mt-1 text-sm text-slate-600">
                        {doctor.qualifications}
                      </p>
                    )}
                  </div>
                  <p className="rounded-full bg-blue-50 px-3 py-1 text-sm font-semibold text-blue-900">
                    {formatLkr(doctor.fee)}
                  </p>
                </div>
                <dl className="mt-5 grid gap-3 border-t border-slate-100 pt-4 text-sm sm:grid-cols-2">
                  <div>
                    <dt className="font-medium text-slate-500">Clinic room</dt>
                    <dd className="mt-1 text-slate-900">
                      {roomName ?? "Room assigned per session"}
                    </dd>
                  </div>
                  <div>
                    <dt className="font-medium text-slate-500">
                      Next available
                    </dt>
                    <dd className="mt-1 text-slate-900">{nextAvailable}</dd>
                  </div>
                </dl>
                <div className="mt-5 flex flex-col gap-2 sm:flex-row">
                  <Link
                    href={bookHref}
                    className="inline-flex min-h-10 items-center justify-center rounded-md bg-blue-700 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
                  >
                    {sessionToken ? "Book appointment" : "Login to book"}
                  </Link>
                  <Link
                    href={`/doctors/${doctor.id}`}
                    className="inline-flex min-h-10 items-center justify-center rounded-md border border-slate-300 px-4 py-2 text-sm font-semibold text-slate-800 hover:bg-slate-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
                  >
                    View profile
                  </Link>
                </div>
              </Card>
            );
          })}
        </div>
      )}
    </div>
  );
}
