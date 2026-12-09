"use client";

import { useState, type FormEvent } from "react";

import { ACTION_LABELS, ROLE_LABELS } from "@/components/admin/labels";
import { useApiQuery } from "@/components/admin/useApiQuery";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { DataTable, type DataTableColumn } from "@/components/ui/DataTable";
import { ErrorState } from "@/components/ui/ErrorState";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { LoadingState } from "@/components/ui/LoadingState";
import { Pagination } from "@/components/ui/Pagination";
import { Select } from "@/components/ui/Select";
import { formatDateTime } from "@/lib/format";
import { AUDIT_ACTIONS, type AuditAction, type AuditLogEntry, type PageResponse } from "@/lib/types/admin";

const PAGE_SIZE = 25;

type Filters = { action: AuditAction | ""; from: string; to: string };

const WARNING_ACTIONS: AuditAction[] = ["LOGIN_FAILED", "ACCOUNT_LOCKED", "USER_DEACTIVATED", "PASSWORD_RESET"];

/** Read-only, newest-first view of the append-only audit log. */
export function AuditLogViewer() {
  const [draft, setDraft] = useState<Filters>({ action: "", from: "", to: "" });
  const [filters, setFilters] = useState<Filters>({ action: "", from: "", to: "" });
  const [filterError, setFilterError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const params = new URLSearchParams({ page: String(page), size: String(PAGE_SIZE) });
  if (filters.action) params.set("action", filters.action);
  if (filters.from) params.set("from", filters.from);
  if (filters.to) params.set("to", filters.to);
  const { data, error, loading, reload } = useApiQuery<PageResponse<AuditLogEntry>>(
    `/admin/audit-logs?${params.toString()}`,
    "The audit log could not be loaded.",
  );

  function apply(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (draft.from && draft.to && draft.from > draft.to) {
      setFilterError("The start date must be on or before the end date.");
      return;
    }
    setFilterError(null);
    setPage(0);
    setFilters({ ...draft });
  }

  function clear() {
    const empty: Filters = { action: "", from: "", to: "" };
    setDraft(empty);
    setFilterError(null);
    setPage(0);
    setFilters(empty);
  }

  const columns: DataTableColumn<AuditLogEntry>[] = [
    { key: "createdAt", header: "When", render: (_, row) => formatDateTime(row.createdAt) },
    {
      key: "action",
      header: "Action",
      render: (_, row) => (
        <Badge tone={WARNING_ACTIONS.includes(row.action) ? "warning" : "neutral"}>{ACTION_LABELS[row.action]}</Badge>
      ),
    },
    {
      key: "actorUserId",
      header: "By",
      render: (_, row) =>
        row.actorUserId === null ? "—" : `${row.actorRole ? ROLE_LABELS[row.actorRole] : "User"} #${row.actorUserId}`,
    },
    {
      key: "targetType",
      header: "Target",
      render: (_, row) => (row.targetType ? `${row.targetType}${row.targetId !== null ? ` #${row.targetId}` : ""}` : "—"),
    },
    { key: "ipAddress", header: "IP address", render: (_, row) => row.ipAddress ?? "—" },
    { key: "details", header: "Details", render: (_, row) => row.details ?? "—", className: "max-w-xs whitespace-normal" },
  ];

  return (
    <div className="space-y-5">
      <div>
        <h2 className="text-xl font-semibold text-slate-900">Audit log</h2>
        <p className="mt-1 text-sm text-slate-600">
          Security events, newest first. Entries cannot be edited or deleted.
        </p>
      </div>

      <form
        onSubmit={apply}
        noValidate
        className="grid gap-3 rounded-lg border border-slate-200 bg-white p-4 sm:grid-cols-2 lg:grid-cols-[1fr_11rem_11rem_auto] lg:items-end"
      >
        <FormField label="Action">
          <Select value={draft.action} onChange={(event) => setDraft({ ...draft, action: event.target.value as AuditAction | "" })}>
            <option value="">All actions</option>
            {AUDIT_ACTIONS.map((action) => (
              <option key={action} value={action}>
                {ACTION_LABELS[action]}
              </option>
            ))}
          </Select>
        </FormField>
        <FormField label="From" error={filterError ?? undefined}>
          <Input type="date" value={draft.from} onChange={(event) => setDraft({ ...draft, from: event.target.value })} />
        </FormField>
        <FormField label="To">
          <Input type="date" value={draft.to} onChange={(event) => setDraft({ ...draft, to: event.target.value })} />
        </FormField>
        <div className="flex gap-2">
          <Button type="submit">Filter</Button>
          <Button variant="ghost" onClick={clear}>
            Clear
          </Button>
        </div>
      </form>

      {loading && !data ? (
        <LoadingState message="Loading audit log…" />
      ) : error ? (
        <ErrorState message={error} onRetry={reload} />
      ) : data ? (
        <div className="space-y-4">
          <p className="text-sm text-slate-600" aria-live="polite">
            {data.totalElements} {data.totalElements === 1 ? "entry" : "entries"}
          </p>
          <DataTable
            columns={columns}
            rows={data.content}
            rowKey={(row) => row.id}
            emptyMessage="No audit entries match these filters."
          />
          {data.totalPages > 1 && (
            <Pagination page={data.page + 1} totalPages={data.totalPages} onChange={(next) => setPage(next - 1)} />
          )}
        </div>
      ) : null}
    </div>
  );
}
