import Link from "next/link";
import { Suspense } from "react";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { formatDate } from "@/lib/format";
import { serverApi } from "@/lib/server-api";

type Specialisation = {
  id: number;
  name: string;
  description: string;
};

type PublicNotice = {
  id: number;
  title: string;
  body: string;
  publishedAt: string | null;
};

const SAMPLE_SPECIALISATIONS: Specialisation[] = [
  { id: 1, name: "Cardiology", description: "Heart and circulatory care" },
  { id: 2, name: "Dermatology", description: "Skin, hair and nail care" },
  { id: 3, name: "General Medicine", description: "Everyday health and wellbeing" },
  {
    id: 4,
    name: "Obstetrics & Gynaecology",
    description: "Women's health and maternity care",
  },
  { id: 5, name: "Orthopaedics", description: "Bone, joint and muscle care" },
  { id: 6, name: "Paediatrics", description: "Healthcare for children" },
];

const SAMPLE_NOTICES: PublicNotice[] = [
  {
    id: 1,
    title: "Welcome to Lanka Care Hospital",
    body: "MediChannel helps you find a doctor and plan your next visit.",
    publishedAt: "2026-12-01T09:00:00+05:30",
  },
  {
    id: 2,
    title: "Please arrive before your appointment",
    body: "Allow time for registration at the reception desk before your session.",
    publishedAt: "2026-11-28T09:00:00+05:30",
  },
  {
    id: 3,
    title: "Online consultations",
    body: "Check the session details to see whether online appointments are available.",
    publishedAt: "2026-11-25T09:00:00+05:30",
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

function toSpecialisation(value: unknown): Specialisation | null {
  if (!isRecord(value)) return null;
  const id = Number(value.id);
  if (!Number.isSafeInteger(id) || typeof value.name !== "string") return null;
  return {
    id,
    name: value.name,
    description:
      typeof value.description === "string" && value.description.trim()
        ? value.description
        : "Explore doctors in this area of care.",
  };
}

function toNotice(value: unknown): PublicNotice | null {
  if (!isRecord(value)) return null;
  const id = Number(value.id);
  if (
    !Number.isSafeInteger(id) ||
    typeof value.title !== "string" ||
    typeof value.body !== "string"
  ) {
    return null;
  }
  const publishedAt =
    typeof value.publishedAt === "string" &&
    !Number.isNaN(Date.parse(value.publishedAt))
      ? value.publishedAt
      : null;
  return { id, title: value.title, body: value.body, publishedAt };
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
    // The sample catalogue keeps the public page useful when the API is unavailable.
  }
  return { items: SAMPLE_SPECIALISATIONS, isSample: true };
}

async function loadNotices(): Promise<{
  items: PublicNotice[];
  isSample: boolean;
}> {
  try {
    const response = await serverApi<unknown>(
      "/public/notices?page=0&size=3",
      { auth: false, cache: "no-store" },
    );
    const items = extractRows(response)
      .map(toNotice)
      .filter((item): item is PublicNotice => item !== null)
      .slice(0, 3);
    if (items.length > 0) return { items, isSample: false };
  } catch {
    // Public notices have a small fictional preview as an offline fallback.
  }
  return { items: SAMPLE_NOTICES, isSample: true };
}

function HomeFallback() {
  return (
    <section
      aria-busy="true"
      className="mx-auto max-w-7xl px-4 py-16 text-sm text-slate-600 sm:px-6 lg:px-8"
    >
      Loading hospital information…
    </section>
  );
}

export default function HomePage() {
  return (
    <Suspense fallback={<HomeFallback />}>
      <HomeContent />
    </Suspense>
  );
}

async function HomeContent() {
  const [specialisations, notices] = await Promise.all([
    loadSpecialisations(),
    loadNotices(),
  ]);
  const showingSamples = specialisations.isSample || notices.isSample;

  return (
    <div>
      <section className="bg-gradient-to-br from-blue-950 via-blue-900 to-teal-800 text-white">
        <div className="mx-auto grid max-w-7xl gap-10 px-4 py-16 sm:px-6 sm:py-20 lg:grid-cols-[1.2fr_0.8fr] lg:items-center lg:px-8 lg:py-24">
          <div>
            <p className="text-sm font-semibold tracking-wide text-teal-200 uppercase">
              Lanka Care Hospital · Colombo
            </p>
            <h1 className="mt-4 max-w-2xl text-4xl leading-tight font-bold sm:text-5xl">
              Better care starts with the right connection.
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-blue-100 sm:text-lg">
              Find a doctor, explore clinic sessions, and plan your next visit
              with MediChannel.
            </p>
            <form
              action="/doctors"
              method="get"
              className="mt-8 flex flex-col gap-3 rounded-lg bg-white p-3 sm:flex-row"
            >
              <label className="sr-only" htmlFor="doctor-search">
                Search doctors or specialisations
              </label>
              <input
                id="doctor-search"
                name="q"
                type="search"
                placeholder="Doctor name or specialisation"
                className="min-h-11 min-w-0 flex-1 rounded-md border border-slate-300 px-3 text-sm text-slate-900 outline-none focus-visible:ring-2 focus-visible:ring-blue-700"
              />
              <button
                type="submit"
                className="min-h-11 rounded-md bg-blue-700 px-5 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
              >
                Search doctors
              </button>
            </form>
            <div className="mt-5 flex flex-wrap items-center gap-x-5 gap-y-2 text-sm text-blue-100">
              <Link className="font-semibold underline underline-offset-4" href="/doctors">
                Browse all doctors
              </Link>
              <Link className="hover:text-white" href="/register">
                Create an account
              </Link>
              <Link className="hover:text-white" href="/login">
                Log in
              </Link>
            </div>
          </div>
          <Card className="border-white/20 bg-white/10 text-white shadow-xl backdrop-blur-sm">
            <p className="text-sm font-semibold text-teal-200">MediChannel</p>
            <h2 className="mt-2 text-2xl font-semibold">
              Care that fits your day
            </h2>
            <p className="mt-3 text-sm leading-6 text-blue-100">
              Discover in-person and online sessions, then choose the option
              that works for you.
            </p>
            <Link
              href="/doctors"
              className="mt-6 inline-flex min-h-10 items-center rounded-md bg-white px-4 py-2 text-sm font-semibold text-blue-900 hover:bg-blue-50 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white focus-visible:ring-offset-2 focus-visible:ring-offset-blue-900"
            >
              Find a doctor
            </Link>
          </Card>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-4 md:grid-cols-3">
          <Card>
            <span className="text-sm font-semibold text-blue-800">01 · Discover</span>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">
              Find the right specialist
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Search doctors by name, area of care, and available clinic day.
            </p>
          </Card>
          <Card>
            <span className="text-sm font-semibold text-blue-800">02 · Choose</span>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">
              Explore session options
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              Review upcoming physical and online sessions before you book.
            </p>
          </Card>
          <Card>
            <span className="text-sm font-semibold text-blue-800">03 · Stay informed</span>
            <h2 className="mt-2 text-lg font-semibold text-slate-900">
              Keep your care in reach
            </h2>
            <p className="mt-2 text-sm leading-6 text-slate-600">
              See hospital notices and manage appointments in one place.
            </p>
          </Card>
        </div>
      </section>

      <section className="bg-slate-50">
        <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-sm font-semibold text-blue-800">Explore care</p>
              <h2 className="mt-1 text-2xl font-bold text-slate-900">
                Browse specialisations
              </h2>
            </div>
            <Link
              href="/doctors"
              className="text-sm font-semibold text-blue-800 hover:text-blue-950"
            >
              View all doctors <span aria-hidden="true">→</span>
            </Link>
          </div>
          {showingSamples && (
            <Alert variant="info" className="mt-5">
              Some directory information is sample content while live hospital
              services are unavailable.
            </Alert>
          )}
          <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {specialisations.items.map((specialisation) => (
              <Link
                key={specialisation.id}
                href={`/doctors?spec=${encodeURIComponent(String(specialisation.id))}`}
                className="group rounded-lg focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
              >
                <Card className="h-full transition-colors group-hover:border-blue-300 group-hover:bg-blue-50">
                  <span
                    aria-hidden="true"
                    className="inline-flex size-10 items-center justify-center rounded-full bg-blue-100 text-sm font-bold text-blue-900"
                  >
                    {specialisation.name.slice(0, 1)}
                  </span>
                  <h3 className="mt-4 font-semibold text-slate-900">
                    {specialisation.name}
                  </h3>
                  <p className="mt-1 text-sm text-slate-600">
                    {specialisation.description}
                  </p>
                </Card>
              </Link>
            ))}
          </div>
        </div>
      </section>

      <section className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="flex items-end justify-between gap-4">
          <div>
            <p className="text-sm font-semibold text-blue-800">From the hospital</p>
            <h2 className="mt-1 text-2xl font-bold text-slate-900">
              Recent notices
            </h2>
          </div>
          <Link
            href="/notices"
            className="shrink-0 text-sm font-semibold text-blue-800 hover:text-blue-950"
          >
            All notices
          </Link>
        </div>
        <div className="mt-6 grid gap-4 md:grid-cols-3">
          {notices.items.map((notice) => (
            <Card key={notice.id}>
              {notice.publishedAt && (
                <p className="text-xs font-medium text-slate-500">
                  {formatDate(notice.publishedAt)}
                </p>
              )}
              <h3 className="mt-2 font-semibold text-slate-900">
                {notice.title}
              </h3>
              <p className="mt-2 line-clamp-3 text-sm leading-6 text-slate-600">
                {notice.body}
              </p>
            </Card>
          ))}
        </div>
        {notices.isSample && (
          <p className="mt-4 text-xs text-slate-500">
            Showing a sample notice preview.
          </p>
        )}
      </section>
    </div>
  );
}
