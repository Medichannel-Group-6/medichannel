import type { Metadata } from "next";
import { Suspense } from "react";
import { connection } from "next/server";

export const metadata: Metadata = {
  title: "Hello World | MediChannel",
};

type Health = { ok: true; status: string } | { ok: false; reason: string };

async function getBackendHealth(): Promise<Health> {
  const base = process.env.API_BASE_URL;
  if (!base) return { ok: false, reason: "API_BASE_URL is not set" };
  try {
    const res = await fetch(`${base}/actuator/health`, {
      cache: "no-store",
      signal: AbortSignal.timeout(3000),
    });
    const body = (await res.json()) as { status?: string };
    return { ok: true, status: body.status ?? `HTTP ${res.status}` };
  } catch {
    return { ok: false, reason: "Backend is not reachable" };
  }
}

async function BackendStatus() {
  await connection(); // render per request, never at build time
  const health = await getBackendHealth();
  const up = health.ok && health.status === "UP";

  return (
    <div className="flex items-center gap-3 rounded-lg border border-slate-200 px-4 py-3">
      <span
        aria-hidden
        className={`h-2.5 w-2.5 rounded-full ${up ? "bg-emerald-500" : "bg-rose-500"}`}
      />
      <p className="text-sm text-slate-700">
        Spring Boot API + PostgreSQL:{" "}
        <span className="font-semibold">
          {health.ok ? health.status : "DOWN"}
        </span>
        {!health.ok && <span className="text-slate-500"> — {health.reason}</span>}
      </p>
    </div>
  );
}

export default function HelloPage() {
  return (
    <main className="flex flex-1 items-center justify-center p-6">
      <section className="w-full max-w-md space-y-6 text-center">
        <p className="text-sm font-medium uppercase tracking-wide text-sky-700">
          Lanka Care Hospital · MediChannel
        </p>
        <h1 className="text-4xl font-bold text-slate-900">Hello, world!</h1>
        <p className="text-slate-600">
          The Next.js frontend is running. Below is the live status of the backend stack.
        </p>
        <Suspense
          fallback={
            <div className="rounded-lg border border-slate-200 px-4 py-3 text-sm text-slate-500">
              Checking backend…
            </div>
          }
        >
          <BackendStatus />
        </Suspense>
      </section>
    </main>
  );
}
