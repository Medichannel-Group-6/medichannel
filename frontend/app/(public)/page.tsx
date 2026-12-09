import Link from "next/link";
import { Suspense } from "react";
import { serverApi } from "@/lib/server-api";
import type { Notice, PageResponse, Specialisation } from "@/lib/types/catalogue";

type Collection<T> = {
  items: T[];
  error: string | null;
};

function getItems<T>(response: T[] | PageResponse<T>): T[] {
  return Array.isArray(response) ? response : response.content;
}

async function loadCollection<T>(path: string): Promise<Collection<T>> {
  try {
    const response = await serverApi<T[] | PageResponse<T>>(path, {
      auth: false,
      next: { revalidate: 60 },
    });
    return { items: getItems(response), error: null };
  } catch (error) {
    return {
      items: [],
      error: error instanceof Error ? error.message : "Public information is unavailable.",
    };
  }
}

function formatDate(value: string | null): string | null {
  if (!value) return null;
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat("en-LK", {
    dateStyle: "medium",
    timeZone: "Asia/Colombo",
  }).format(date);
}

async function PublicHighlights() {
  const [specialisations, notices] = await Promise.all([
    loadCollection<Specialisation>("/public/specialisations"),
    loadCollection<Notice>("/public/notices?page=0&size=3"),
  ]);

  return (
    <>
      <section aria-labelledby="quick-search-title" className="mx-auto w-full max-w-6xl px-4 py-10 sm:px-6">
        <div className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-8">
          <h2 id="quick-search-title" className="text-2xl font-semibold text-slate-900">
            Find the right doctor
          </h2>
          <p className="mt-2 text-slate-600">Search by doctor name or area of care.</p>
          <form action="/doctors" method="get" className="mt-6 grid gap-4 sm:grid-cols-[1fr_1fr_auto]">
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Doctor name
              <input
                name="name"
                type="search"
                placeholder="Search doctors"
                className="min-h-11 rounded-lg border border-slate-300 px-3 text-base"
              />
            </label>
            <label className="grid gap-1.5 text-sm font-medium text-slate-700">
              Specialisation
              <select
                name="specialisationId"
                defaultValue=""
                className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-base"
              >
                <option value="">All specialisations</option>
                {specialisations.items.map((specialisation) => (
                  <option key={specialisation.id} value={specialisation.id}>
                    {specialisation.name}
                  </option>
                ))}
              </select>
            </label>
            <button
              type="submit"
              className="min-h-11 self-end rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
            >
              Search doctors
            </button>
          </form>
          {specialisations.error && (
            <p role="alert" className="mt-3 text-sm text-red-700">{specialisations.error}</p>
          )}
        </div>
      </section>

      <section aria-labelledby="specialisations-title" className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">Care that fits</p>
            <h2 id="specialisations-title" className="mt-1 text-2xl font-semibold text-slate-900">
              Browse specialisations
            </h2>
          </div>
          <Link className="font-semibold text-teal-800 underline-offset-4 hover:underline" href="/doctors">
            View all doctors
          </Link>
        </div>
        {specialisations.items.length > 0 ? (
          <div className="mt-5 flex flex-wrap gap-3">
            {specialisations.items.map((specialisation) => (
              <Link
                key={specialisation.id}
                href={`/doctors?specialisationId=${specialisation.id}`}
                className="rounded-full border border-teal-200 bg-teal-50 px-4 py-2 text-sm font-medium text-teal-900 hover:bg-teal-100 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
              >
                {specialisation.name}
              </Link>
            ))}
          </div>
        ) : (
          <p className="mt-4 text-slate-600">
            {specialisations.error ? "Specialisations could not be loaded." : "No specialisations are available yet."}
          </p>
        )}
      </section>

      <section aria-labelledby="notices-title" className="mx-auto w-full max-w-6xl px-4 py-8 sm:px-6">
        <h2 id="notices-title" className="text-2xl font-semibold text-slate-900">Latest hospital notices</h2>
        {notices.error && <p role="alert" className="mt-3 text-sm text-red-700">{notices.error}</p>}
        {notices.items.length > 0 ? (
          <ul className="mt-5 grid gap-4 md:grid-cols-3">
            {notices.items.slice(0, 3).map((notice) => (
              <li key={notice.id} className="rounded-xl border border-slate-200 bg-white p-5">
                <h3 className="font-semibold text-slate-900">{notice.title}</h3>
                {formatDate(notice.publishedAt) && (
                  <time dateTime={notice.publishedAt ?? undefined} className="mt-1 block text-sm text-slate-500">
                    {formatDate(notice.publishedAt)}
                  </time>
                )}
                <p className="mt-3 whitespace-pre-line text-sm leading-6 text-slate-700">{notice.body}</p>
              </li>
            ))}
          </ul>
        ) : (
          !notices.error && <p className="mt-4 text-slate-600">There are no published notices right now.</p>
        )}
      </section>
    </>
  );
}

function HighlightsFallback() {
  return (
    <div role="status" className="mx-auto w-full max-w-6xl px-4 py-10 text-slate-600 sm:px-6">
      Loading hospital information…
    </div>
  );
}

export default function HomePage() {
  return (
    <main className="flex-1">
      <section className="bg-gradient-to-br from-teal-900 to-cyan-800 text-white">
        <div className="mx-auto grid min-h-[24rem] w-full max-w-6xl content-center gap-6 px-4 py-14 sm:px-6 md:grid-cols-[1.3fr_0.7fr]">
          <div>
            <p className="font-semibold uppercase tracking-[0.16em] text-teal-100">MediChannel</p>
            <h1 className="mt-4 max-w-3xl text-4xl font-bold leading-tight sm:text-5xl">
              Channel your doctor at Lanka Care Hospital
            </h1>
            <p className="mt-5 max-w-2xl text-lg leading-7 text-teal-50">
              Find a specialist, book a session and keep up with your place in the queue.
            </p>
            <Link
              href="/doctors"
              className="mt-7 inline-flex min-h-11 items-center rounded-lg bg-white px-5 font-semibold text-teal-900 hover:bg-teal-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              Find a doctor
            </Link>
          </div>
          <div className="hidden items-center justify-center md:flex" aria-hidden="true">
            <div className="grid h-48 w-48 place-items-center rounded-full border border-white/30 bg-white/10 text-7xl font-light">+</div>
          </div>
        </div>
      </section>

      <Suspense fallback={<HighlightsFallback />}>
        <PublicHighlights />
      </Suspense>

      <section aria-labelledby="how-it-works-title" className="bg-slate-50 px-4 py-12 sm:px-6">
        <div className="mx-auto max-w-6xl">
          <h2 id="how-it-works-title" className="text-2xl font-semibold text-slate-900">How it works</h2>
          <ol className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {[
              ["Search", "Find a doctor by name or specialisation."],
              ["Book", "Choose a suitable session and reserve your appointment."],
              ["Follow the queue live", "Check session progress and your estimated turn."],
              ["Consult online", "Join an online consultation when your doctor calls."],
            ].map(([title, description], index) => (
              <li key={title} className="rounded-xl border border-slate-200 bg-white p-5">
                <span className="grid h-9 w-9 place-items-center rounded-full bg-teal-100 font-semibold text-teal-900">
                  {index + 1}
                </span>
                <h3 className="mt-4 font-semibold text-slate-900">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-slate-600">{description}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>
    </main>
  );
}
