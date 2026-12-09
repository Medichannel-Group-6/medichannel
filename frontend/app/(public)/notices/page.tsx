import Link from "next/link";
import { Suspense } from "react";
import { Alert } from "@/components/ui/Alert";
import { Card } from "@/components/ui/Card";
import { EmptyState } from "@/components/ui/EmptyState";
import { formatDate } from "@/lib/format";
import { serverApi } from "@/lib/server-api";

type PublicNotice = {
  id: number;
  title: string;
  body: string;
  publishedAt: string | null;
};

const SAMPLE_NOTICES: PublicNotice[] = [
  {
    id: 1,
    title: "Welcome to Lanka Care Hospital",
    body: "MediChannel helps you find a doctor and plan your next visit. Browse the doctor directory to learn about specialisations and upcoming sessions.",
    publishedAt: "2026-12-01T09:00:00+05:30",
  },
  {
    id: 2,
    title: "Please arrive before your appointment",
    body: "Allow time for registration at the reception desk before your session. Please have your booking details ready when you arrive.",
    publishedAt: "2026-11-28T09:00:00+05:30",
  },
  {
    id: 3,
    title: "Online consultations",
    body: "Some doctors offer online sessions. Check the doctor profile and session details to see which appointment options are available.",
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

async function loadNotices(): Promise<{
  items: PublicNotice[];
  isSample: boolean;
}> {
  try {
    const response = await serverApi<unknown>(
      "/public/notices?page=0&size=100",
      { auth: false, cache: "no-store" },
    );
    const items = extractRows(response)
      .map(toNotice)
      .filter((item): item is PublicNotice => item !== null);
    if (items.length > 0) return { items, isSample: false };
  } catch {
    // Sample notices keep the public page useful when the API is unavailable.
  }
  return { items: SAMPLE_NOTICES, isSample: true };
}

function NoticesFallback() {
  return (
    <section
      aria-busy="true"
      className="mx-auto max-w-5xl px-4 py-12 text-sm text-slate-600 sm:px-6 lg:px-8"
    >
      Loading hospital notices…
    </section>
  );
}

export default function NoticesPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  return (
    <Suspense fallback={<NoticesFallback />}>
      <NoticesContent searchParams={searchParams} />
    </Suspense>
  );
}

async function NoticesContent({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const [{ items, isSample }, params] = await Promise.all([
    loadNotices(),
    searchParams,
  ]);
  const query = (params.q ?? "").trim().toLowerCase();
  const notices = items.filter(
    (notice) =>
      !query ||
      `${notice.title} ${notice.body}`.toLowerCase().includes(query),
  );

  return (
    <div className="mx-auto max-w-5xl px-4 py-10 sm:px-6 lg:px-8">
      <header>
        <p className="text-sm font-semibold text-blue-800">
          Lanka Care Hospital
        </p>
        <h1 className="mt-2 text-3xl font-bold text-slate-900">
          Hospital notices
        </h1>
        <p className="mt-3 max-w-2xl text-slate-600">
          Read the latest updates and information for patients and visitors.
        </p>
      </header>

      <form
        action="/notices"
        method="get"
        className="mt-6 flex flex-col gap-3 sm:flex-row"
      >
        <label className="sr-only" htmlFor="notice-search">
          Search notices
        </label>
        <input
          id="notice-search"
          name="q"
          type="search"
          defaultValue={params.q}
          placeholder="Search notices"
          className="min-h-11 min-w-0 flex-1 rounded-md border border-slate-300 bg-white px-3 text-sm text-slate-900 outline-none focus-visible:border-blue-700 focus-visible:ring-2 focus-visible:ring-blue-200"
        />
        <button
          type="submit"
          className="min-h-11 rounded-md bg-blue-700 px-5 py-2 text-sm font-semibold text-white hover:bg-blue-800 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700 focus-visible:ring-offset-2"
        >
          Search notices
        </button>
        {query && (
          <Link
            href="/notices"
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-300 px-4 text-sm font-medium text-slate-700 hover:bg-slate-50"
          >
            Clear
          </Link>
        )}
      </form>

      {isSample && (
        <Alert variant="info" className="mt-6">
          Live notices are unavailable or none have been published. Showing
          sample hospital notices.
        </Alert>
      )}

      <section aria-label="Notices" className="mt-7 space-y-4">
        {notices.length === 0 ? (
          <Card>
            <EmptyState
              icon="ⓘ"
              text="No notices match your search. Try another keyword."
              action={
                <Link
                  href="/notices"
                  className="text-sm font-semibold text-blue-800 hover:text-blue-950"
                >
                  View all notices
                </Link>
              }
            />
          </Card>
        ) : (
          notices.map((notice) => {
            const summary =
              notice.body.length > 220
                ? `${notice.body.slice(0, 220).trimEnd()}…`
                : notice.body;
            const hasMore = summary !== notice.body;

            return (
              <Card key={notice.id}>
                {notice.publishedAt && (
                  <p className="text-xs font-medium text-slate-500">
                    Published {formatDate(notice.publishedAt)}
                  </p>
                )}
                <h2 className="mt-2 text-lg font-semibold text-slate-900">
                  {notice.title}
                </h2>
                <p className="mt-2 whitespace-pre-line text-sm leading-6 text-slate-700">
                  {summary}
                </p>
                {hasMore && (
                  <details className="mt-3 text-sm">
                    <summary className="w-fit cursor-pointer font-semibold text-blue-800 hover:text-blue-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-700">
                      Read full notice
                    </summary>
                    <p className="mt-3 whitespace-pre-line leading-6 text-slate-700">
                      {notice.body}
                    </p>
                  </details>
                )}
              </Card>
            );
          })
        )}
      </section>
    </div>
  );
}
