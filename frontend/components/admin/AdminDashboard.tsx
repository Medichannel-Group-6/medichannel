"use client";

import Link from "next/link";
import { ROLE_LABELS } from "@/components/admin/labels";
import { useApiQuery } from "@/components/admin/useApiQuery";
import { Card } from "@/components/ui/Card";
import { ErrorState } from "@/components/ui/ErrorState";
import { LoadingState } from "@/components/ui/LoadingState";
import type { AdminDashboard as AdminDashboardData } from "@/lib/types/admin";
import type { Role } from "@/lib/types/auth";

const ROLES: Role[] = ["CUSTOMER", "DOCTOR", "MANAGER", "ADMIN"];

function Stat({ label, value, tone = "slate" }: { label: string; value: number; tone?: "slate" | "red" | "amber" }) {
  const colour = tone === "red" ? "text-red-700" : tone === "amber" ? "text-amber-700" : "text-slate-900";
  return (
    <Card>
      <p className="text-sm text-slate-600">{label}</p>
      <p className={`mt-1 text-3xl font-bold ${colour}`}>{value.toLocaleString("en-LK")}</p>
    </Card>
  );
}

/** System overview: account counts and sign-in activity. No personal or medical data. */
export function AdminDashboard() {
  const { data, error, loading, reload } = useApiQuery<AdminDashboardData>(
    "/admin/dashboard",
    "The dashboard could not be loaded.",
  );

  if (loading && !data) return <LoadingState message="Loading dashboard…" />;
  if (error) return <ErrorState message={error} onRetry={reload} />;
  if (!data) return null;

  const totalUsers = ROLES.reduce((sum, role) => sum + (data.usersByRole[role] ?? 0), 0);

  return (
    <div className="space-y-6">
      <section aria-labelledby="accounts-heading" className="space-y-3">
        <h2 id="accounts-heading" className="text-lg font-semibold text-slate-900">
          Accounts
        </h2>
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          <Stat label="All accounts" value={totalUsers} />
          <Stat label="Active" value={data.activeCount} />
          <Stat label="Inactive" value={data.inactiveCount} tone={data.inactiveCount > 0 ? "amber" : "slate"} />
          <Stat label="Locked right now" value={data.lockedNow} tone={data.lockedNow > 0 ? "red" : "slate"} />
        </div>
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <h2 className="text-lg font-semibold text-slate-900">Accounts by role</h2>
          <ul className="mt-4 divide-y divide-slate-100">
            {ROLES.map((role) => (
              <li key={role} className="flex items-center justify-between py-2 text-sm">
                <span className="text-slate-700">{ROLE_LABELS[role]}</span>
                <span className="font-semibold text-slate-900">{data.usersByRole[role] ?? 0}</span>
              </li>
            ))}
          </ul>
          <Link
            href="/admin/users"
            className="mt-4 inline-block text-sm font-medium text-blue-800 underline-offset-2 hover:underline"
          >
            Manage accounts
          </Link>
        </Card>
        <Card>
          <h2 className="text-lg font-semibold text-slate-900">Last 24 hours</h2>
          <ul className="mt-4 divide-y divide-slate-100">
            <li className="flex items-center justify-between py-2 text-sm">
              <span className="text-slate-700">Successful sign-ins</span>
              <span className="font-semibold text-slate-900">{data.loginsLast24h}</span>
            </li>
            <li className="flex items-center justify-between py-2 text-sm">
              <span className="text-slate-700">Failed sign-ins</span>
              <span className={`font-semibold ${data.failedLoginsLast24h > 0 ? "text-red-700" : "text-slate-900"}`}>
                {data.failedLoginsLast24h}
              </span>
            </li>
          </ul>
          <Link
            href="/admin/audit-logs"
            className="mt-4 inline-block text-sm font-medium text-blue-800 underline-offset-2 hover:underline"
          >
            Open audit log
          </Link>
        </Card>
      </div>
    </div>
  );
}
