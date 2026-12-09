"use client";

import Link from "next/link";
import { useState, type FormEvent } from "react";

import { errorMessage, ROLE_LABELS } from "@/components/admin/labels";
import { TemporaryPasswordNotice } from "@/components/admin/TemporaryPasswordNotice";
import { useApiQuery } from "@/components/admin/useApiQuery";
import { Alert } from "@/components/ui/Alert";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { ConfirmDialog } from "@/components/ui/ConfirmDialog";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/ErrorState";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";
import { Modal } from "@/components/ui/Modal";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { useCurrentUser } from "@/hooks/useCurrentUser";
import { api } from "@/lib/api";
import { formatDateTime } from "@/lib/format";
import type { AdminUser, PageResponse, TemporaryPasswordResponse } from "@/lib/types/admin";
import type { Role } from "@/lib/types/auth";

const PAGE_SIZE = 20;

type Filters = { q: string; role: Role | "" };

type PendingAction =
  | { kind: "status"; user: AdminUser; active: boolean }
  | { kind: "reset"; user: AdminUser };

function accountLabel(user: AdminUser): string {
  return user.displayName ? `${user.displayName} (${user.email})` : user.email;
}

/** Search, activate/deactivate and reset staff passwords. The admin's own row has no actions. */
export function UserManager() {
  const { user: me } = useCurrentUser();
  const [draft, setDraft] = useState<Filters>({ q: "", role: "" });
  const [filters, setFilters] = useState<Filters>({ q: "", role: "" });
  const [page, setPage] = useState(0);
  const [pending, setPending] = useState<PendingAction | null>(null);
  const [working, setWorking] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [message, setMessage] = useState<string | null>(null);
  const [temporary, setTemporary] = useState<{ label: string; password: string } | null>(null);

  const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.role) params.set("role", filters.role);
  const {
    data,
    error: loadError,
    loading,
    reload,
  } = useApiQuery<PageResponse<AdminUser>>(`/admin/users?${params.toString()}`, "Accounts could not be loaded.");

  function search(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setPage(0);
    setFilters({ q: draft.q, role: draft.role });
  }

  async function confirm() {
    if (!pending) return;
    setWorking(true);
    setActionError(null);
    setMessage(null);
    try {
      if (pending.kind === "status") {
        await api.patch<AdminUser>(`/admin/users/${pending.user.id}/status`, { active: pending.active });
        setMessage(`${accountLabel(pending.user)} is now ${pending.active ? "active" : "inactive"}.`);
      } else {
        const result = await api.post<TemporaryPasswordResponse>(`/admin/users/${pending.user.id}/reset-password`);
        setTemporary({ label: accountLabel(pending.user), password: result.temporaryPassword });
      }
      setPending(null);
      reload();
    } catch (failure) {
      setPending(null);
      setActionError(errorMessage(failure, "The change could not be saved."));
    } finally {
      setWorking(false);
    }
  }

  const columns: DataTableColumn<AdminUser>[] = [
    {
      key: "displayName",
      header: "Account",
      render: (_, row) => (
        <div className="min-w-48">
          <p className="font-medium text-slate-900">{row.displayName ?? "—"}</p>
          <p className="text-xs text-slate-600">{row.email}</p>
        </div>
      ),
    },
    { key: "role", header: "Role", render: (_, row) => ROLE_LABELS[row.role] },
    {
      key: "active",
      header: "Status",
      render: (_, row) => (
        <div className="flex flex-wrap gap-1">
          <Badge tone={row.active ? "success" : "neutral"}>{row.active ? "Active" : "Inactive"}</Badge>
          {row.locked && <Badge tone="danger">Locked</Badge>}
          {row.mustChangePassword && <Badge tone="warning">Temporary password</Badge>}
        </div>
      ),
    },
    {
      key: "lastLoginAt",
      header: "Last sign-in",
      render: (_, row) => (row.lastLoginAt ? formatDateTime(row.lastLoginAt) : "Never"),
    },
    {
      key: "id",
      header: <span className="sr-only">Actions</span>,
      render: (_, row) => {
        if (me && me.id === row.id) return <span className="text-xs text-slate-500">You</span>;
        return (
          <div className="flex flex-wrap justify-end gap-2">
            <Button
              size="sm"
              variant={row.active ? "secondary" : "primary"}
              onClick={() => setPending({ kind: "status", user: row, active: !row.active })}
            >
              {row.active ? "Deactivate" : "Activate"}
            </Button>
            {row.role !== "CUSTOMER" && (
              <Button size="sm" variant="ghost" onClick={() => setPending({ kind: "reset", user: row })}>
                Reset password
              </Button>
            )}
          </div>
        );
      },
      className: "text-right",
    },
  ];

  return (
    <div className="space-y-5">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <h2 className="text-xl font-semibold text-slate-900">User accounts</h2>
        <Link
          href="/admin/users/new"
          className="inline-flex min-h-10 items-center justify-center rounded-md bg-blue-700 px-4 text-sm font-medium text-white hover:bg-blue-800"
        >
          New staff account
        </Link>
      </div>

      <form onSubmit={search} className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-[1fr_12rem_auto] sm:items-end">
        <FormField label="Search" hint="Part of a staff name, or a full email address">
          <Input
            type="search"
            maxLength={120}
            value={draft.q}
            onChange={(event) => setDraft({ ...draft, q: event.target.value })}
          />
        </FormField>
        <FormField label="Role">
          <Select value={draft.role} onChange={(event) => setDraft({ ...draft, role: event.target.value as Role | "" })}>
            <option value="">All roles</option>
            <option value="CUSTOMER">Patient</option>
            <option value="DOCTOR">Doctor</option>
            <option value="MANAGER">Manager</option>
            <option value="ADMIN">Admin</option>
          </Select>
        </FormField>
        <Button type="submit">Search</Button>
      </form>

      {temporary && <TemporaryPasswordNotice accountLabel={temporary.label} password={temporary.password} />}
      {message && <Alert variant="success">{message}</Alert>}
      {actionError && <Alert variant="error">{actionError}</Alert>}

      {loading && !data ? (
        <LoadingState message="Loading accounts…" />
      ) : loadError ? (
        <ErrorState message={loadError} onRetry={reload} />
      ) : data ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-600" aria-live="polite">
            {data.totalElements} {data.totalElements === 1 ? "account" : "accounts"}
          </p>
          <DataTable
            columns={columns}
            rows={data.content}
            rowKey={(row) => row.id}
            emptyMessage="No accounts match these filters."
          />
          {data.totalPages > 1 && (
            <Pagination page={data.page + 1} totalPages={data.totalPages} onChange={(next) => setPage(next - 1)} />
          )}
        </div>
      ) : null}

      <ConfirmDialog
        open={pending !== null && !working}
        title={
          pending?.kind === "reset"
            ? "Reset password?"
            : pending?.active
              ? "Activate account?"
              : "Deactivate account?"
        }
        message={
          pending === null
            ? ""
            : pending.kind === "reset"
              ? `${accountLabel(pending.user)} will get a new temporary password and must change it at the next sign-in. The old password stops working now.`
              : pending.active
                ? `${accountLabel(pending.user)} will be able to sign in again. Any lockout is cleared.`
                : `${accountLabel(pending.user)} will not be able to sign in. Their history is kept.`
        }
        confirmLabel={pending?.kind === "reset" ? "Reset password" : pending?.active ? "Activate" : "Deactivate"}
        danger={pending?.kind === "reset" || (pending?.kind === "status" && !pending.active)}
        onConfirm={confirm}
        onCancel={() => setPending(null)}
      />
      <Modal open={working} title="Saving…" onClose={() => undefined}>
        <LoadingState message="Saving the change…" />
      </Modal>
    </div>
  );
}
