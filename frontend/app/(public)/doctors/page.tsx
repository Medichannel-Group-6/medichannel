"use client";

import { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { api } from "@/lib/api";
import { DoctorCard } from "@/components/catalogue/DoctorCard";
import {
  DoctorSearchFilters,
  type DoctorFilterValues,
} from "@/components/catalogue/DoctorSearchFilters";
import type {
  PageResponse,
  PublicDoctor,
  SessionType,
  Specialisation,
} from "@/lib/types/catalogue";

type FetchResult<T> = {
  key: string;
  value?: T;
  error?: string;
};

function collection<T>(response: T[] | PageResponse<T>): T[] {
  return Array.isArray(response) ? response : response.content;
}

function errorMessage(error: unknown): string {
  return error instanceof Error
    ? error.message
    : "The request could not be completed. Please try again.";
}

function parseSessionType(value: string | null): "" | SessionType {
  return value === "PHYSICAL" || value === "ONLINE" ? value : "";
}

function LoadingState() {
  return (
    <p role="status" aria-live="polite" className="rounded-lg bg-slate-50 p-5 text-slate-600">
      Loading doctors…
    </p>
  );
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-lg border border-red-200 bg-red-50 p-5 text-red-900">
      <p>{message}</p>
      <button
        type="button"
        onClick={onRetry}
        className="mt-3 min-h-10 rounded-lg border border-red-300 px-4 font-semibold hover:bg-red-100"
      >
        Retry
      </button>
    </div>
  );
}

function EmptyState() {
  return (
    <div className="rounded-lg border border-dashed border-slate-300 p-8 text-center">
      <h2 className="font-semibold text-slate-900">No doctors found</h2>
      <p className="mt-2 text-slate-600">Try changing or clearing your filters.</p>
    </div>
  );
}

function Pagination({
  page,
  totalPages,
  onChange,
}: {
  page: number;
  totalPages: number;
  onChange: (page: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label="Doctor search pages" className="mt-8 flex items-center justify-center gap-4">
      <button
        type="button"
        disabled={page <= 0}
        onClick={() => onChange(page - 1)}
        className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium disabled:cursor-not-allowed disabled:opacity-50"
      >
        Previous
      </button>
      <span aria-live="polite" className="text-sm text-slate-700">
        Page {page + 1} of {totalPages}
      </span>
      <button
        type="button"
        disabled={page + 1 >= totalPages}
        onClick={() => onChange(page + 1)}
        className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium disabled:cursor-not-allowed disabled:opacity-50"
      >
        Next
      </button>
    </nav>
  );
}

function DoctorDirectory() {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const query = searchParams.toString();
  const [retry, setRetry] = useState(0);
  const requestKey = `${query}|${retry}`;
  const [result, setResult] = useState<FetchResult<PageResponse<PublicDoctor>>>({
    key: "",
  });
  const [specialisationRetry, setSpecialisationRetry] = useState(0);
  const [specialisationResult, setSpecialisationResult] = useState<FetchResult<Specialisation[]>>({
    key: "",
  });

  const initialValues: DoctorFilterValues = {
    name: searchParams.get("name") ?? "",
    specialisationId: searchParams.get("specialisationId") ?? "",
    date: searchParams.get("date") ?? "",
    type: parseSessionType(searchParams.get("type")),
  };

  useEffect(() => {
    let active = true;
    const path = `/public/doctors${query ? `?${query}` : ""}`;
    api.get<PageResponse<PublicDoctor>>(path)
      .then((value) => {
        if (active) setResult({ key: requestKey, value });
      })
      .catch((error: unknown) => {
        if (active) setResult({ key: requestKey, error: errorMessage(error) });
      });
    return () => {
      active = false;
    };
  }, [query, requestKey]);

  useEffect(() => {
    let active = true;
    const key = String(specialisationRetry);
    api.get<Specialisation[] | PageResponse<Specialisation>>("/public/specialisations")
      .then((response) => {
        if (active) setSpecialisationResult({ key, value: collection(response) });
      })
      .catch((error: unknown) => {
        if (active) setSpecialisationResult({ key, error: errorMessage(error) });
      });
    return () => {
      active = false;
    };
  }, [specialisationRetry]);

  function applyFilters(values: DoctorFilterValues) {
    const next = new URLSearchParams();
    if (values.name.trim()) next.set("name", values.name.trim());
    if (values.specialisationId) next.set("specialisationId", values.specialisationId);
    if (values.date) next.set("date", values.date);
    if (values.type) next.set("type", values.type);
    const search = next.toString();
    router.push(search ? `${pathname}?${search}` : pathname);
  }

  function changePage(nextPage: number) {
    const next = new URLSearchParams(searchParams.toString());
    if (nextPage <= 0) next.delete("page");
    else next.set("page", String(nextPage));
    const search = next.toString();
    router.push(search ? `${pathname}?${search}` : pathname);
  }

  const loading = result.key !== requestKey;
  const specialisationsLoading =
    specialisationResult.key !== String(specialisationRetry);

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6">
        <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">Lanka Care Hospital</p>
        <h1 className="mt-1 text-3xl font-bold text-slate-900">Find a doctor</h1>
        <p className="mt-2 text-slate-600">Search specialists and available consultation sessions.</p>
      </header>

      <DoctorSearchFilters
        key={`${initialValues.name}|${initialValues.specialisationId}|${initialValues.date}|${initialValues.type}`}
        specialisations={specialisationResult.value ?? []}
        specialisationsLoading={specialisationsLoading}
        specialisationsError={specialisationResult.key === String(specialisationRetry)
          ? specialisationResult.error ?? null
          : null}
        initialValues={initialValues}
        onApply={applyFilters}
        onRetrySpecialisations={() => setSpecialisationRetry((value) => value + 1)}
      />

      <section aria-labelledby="results-title" className="mt-8">
        <h2 id="results-title" className="sr-only">Doctor search results</h2>
        {loading ? (
          <LoadingState />
        ) : result.error ? (
          <ErrorState message={result.error} onRetry={() => setRetry((value) => value + 1)} />
        ) : result.value && result.value.content.length === 0 ? (
          <EmptyState />
        ) : result.value ? (
          <>
            <p className="mb-4 text-sm text-slate-600">
              {result.value.totalElements} {result.value.totalElements === 1 ? "doctor" : "doctors"} found
            </p>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {result.value.content.map((doctor) => (
                <DoctorCard key={doctor.id} doctor={doctor} />
              ))}
            </div>
            <Pagination
              page={result.value.page}
              totalPages={result.value.totalPages}
              onChange={changePage}
            />
          </>
        ) : (
          <LoadingState />
        )}
      </section>
    </main>
  );
}

export default function DoctorsPage() {
  return (
    <Suspense fallback={<LoadingState />}>
      <DoctorDirectory />
    </Suspense>
  );
}
