import Link from "next/link";
import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ApiError } from "@/lib/api";
import { formatLkr } from "@/lib/format";
import { serverApi } from "@/lib/server-api";
import type { PageResponse, PublicDoctor, PublicSession } from "@/lib/types/catalogue";
import { SessionCard } from "@/components/session/SessionCard";

type DoctorPageProps = {
  params: Promise<{ id: string }>;
};

function LoadingState() {
  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
      <p role="status" aria-live="polite" className="text-slate-600">Loading doctor profile…</p>
    </main>
  );
}

function RequestError({ message, href }: { message: string; href: string }) {
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900">
      <p>{message}</p>
      <a href={href} className="mt-3 inline-block font-semibold underline underline-offset-2">
        Retry
      </a>
    </div>
  );
}

async function DoctorProfile({ params }: DoctorPageProps) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  let doctor: PublicDoctor;
  try {
    doctor = await serverApi<PublicDoctor>(`/public/doctors/${encodeURIComponent(id)}`, {
      auth: false,
      next: { revalidate: 60 },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-10 sm:px-6">
        <RequestError
          message={error instanceof Error ? error.message : "The doctor profile could not be loaded."}
          href={`/doctors/${encodeURIComponent(id)}`}
        />
      </main>
    );
  }

  let sessions: PublicSession[] = [];
  let sessionsError: string | null = null;
  try {
    const response = await serverApi<PageResponse<PublicSession>>(
      `/public/sessions?doctorId=${encodeURIComponent(id)}&page=0&size=100`,
      { auth: false, next: { revalidate: 60 } },
    );
    sessions = response.content;
  } catch (error) {
    sessionsError =
      error instanceof Error ? error.message : "The doctor's sessions could not be loaded.";
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/doctors" className="font-semibold text-teal-800 underline-offset-4 hover:underline">
        Back to doctors
      </Link>
      <header className="mt-5 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
        <p className="font-semibold text-teal-800">{doctor.specialisationName}</p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">{doctor.fullName}</h1>
        <p className="mt-3 text-slate-700">{doctor.qualifications}</p>
        <p className="mt-4 text-lg font-semibold text-slate-900">{formatLkr(doctor.fee)} per session</p>
        <p className="mt-2 text-slate-700">
          {doctor.averageRating === null
            ? "No ratings yet"
            : `${doctor.averageRating.toFixed(1)} / 5 from ${doctor.ratingCount} ${
                doctor.ratingCount === 1 ? "rating" : "ratings"
              }`}
        </p>
        <p className="mt-5 whitespace-pre-line leading-7 text-slate-700">
          {doctor.bio || "A profile biography has not been added yet."}
        </p>
      </header>

      <section aria-labelledby="doctor-sessions-title" className="mt-8">
        <h2 id="doctor-sessions-title" className="text-2xl font-semibold text-slate-900">
          Upcoming sessions
        </h2>
        {sessionsError ? (
          <div className="mt-4">
            <RequestError
              message={sessionsError}
              href={`/doctors/${encodeURIComponent(id)}`}
            />
          </div>
        ) : sessions.length > 0 ? (
          <ul className="mt-5 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {sessions.map((session) => (
              <li key={session.id}>
                <SessionCard session={session} />
              </li>
            ))}
          </ul>
        ) : (
          <p className="mt-4 rounded-xl border border-dashed border-slate-300 p-6 text-slate-600">
            No upcoming sessions are currently available.
          </p>
        )}
      </section>

      {/* FEEDBACK: member3 adds <DoctorFeedbackList doctorId=... /> here in M3-17 */}
    </main>
  );
}

/** Shows a public doctor's profile and upcoming sessions. */
export default function DoctorPage({ params }: DoctorPageProps) {
  return (
    <Suspense fallback={<LoadingState />}>
      <DoctorProfile params={params} />
    </Suspense>
  );
}
