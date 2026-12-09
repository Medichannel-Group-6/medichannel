import { Suspense } from "react";
import { notFound } from "next/navigation";
import { ApiError } from "@/lib/api";
import { serverApi } from "@/lib/server-api";
import type { PublicSession } from "@/lib/types/catalogue";
import { SessionInfo } from "@/components/session/SessionInfo";

type SessionPageProps = {
  params: Promise<{ id: string }>;
};

function LoadingState() {
  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-10 sm:px-6">
      <p role="status" aria-live="polite" className="text-slate-600">Loading session…</p>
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

async function SessionDetail({ params }: SessionPageProps) {
  const { id } = await params;
  if (!/^\d+$/.test(id)) notFound();

  let session: PublicSession;
  try {
    session = await serverApi<PublicSession>(`/public/sessions/${encodeURIComponent(id)}`, {
      auth: false,
      next: { revalidate: 60 },
    });
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) notFound();
    return (
      <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
        <RequestError
          message={error instanceof Error ? error.message : "The session could not be loaded."}
          href={`/sessions/${encodeURIComponent(id)}`}
        />
      </main>
    );
  }

  return (
    <main className="mx-auto w-full max-w-4xl flex-1 px-4 py-8 sm:px-6">
      <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">
        {session.specialisationName}
      </p>
      <h1 className="mt-1 text-3xl font-bold text-slate-900">{session.doctorName}</h1>
      <p className="mt-2 text-slate-600">Session details</p>
      <div className="mt-6">
        <SessionInfo session={session} />
      </div>
    </main>
  );
}

/** Shows a public session's details and booking availability. */
export default function SessionPage({ params }: SessionPageProps) {
  return (
    <Suspense fallback={<LoadingState />}>
      <SessionDetail params={params} />
    </Suspense>
  );
}
