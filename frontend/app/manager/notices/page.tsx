"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ApiError, api } from "@/lib/api";

export const dynamic = "force-dynamic";

type NoticeStatus = "DRAFT" | "PUBLISHED" | "ARCHIVED";
type StatusFilter = NoticeStatus | "ALL";

type Notice = {
  id: number;
  title: string;
  body: string;
  status: NoticeStatus;
  publishedAt: string | null;
  updatedAt: string;
};

type PageResponse<T> = {
  content: T[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

const noticeSchema = z.object({
  title: z.string().trim().min(3, "Enter at least 3 characters.").max(150, "Use 150 characters or fewer."),
  body: z.string().trim().min(3, "Enter at least 3 characters.").max(4000, "Use 4,000 characters or fewer."),
});

type NoticeFormValues = z.infer<typeof noticeSchema>;

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed. Please try again.";
}

function formatDate(value: string | null): string {
  if (!value) return "Not published";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-LK", {
    dateStyle: "medium",
    timeZone: "Asia/Colombo",
  }).format(date);
}

function StatusBadge({ status }: { status: NoticeStatus }) {
  const classes: Record<NoticeStatus, string> = {
    DRAFT: "bg-slate-100 text-slate-800",
    PUBLISHED: "bg-emerald-100 text-emerald-900",
    ARCHIVED: "bg-amber-100 text-amber-900",
  };
  return (
    <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${classes[status]}`}>
      {status.charAt(0) + status.slice(1).toLowerCase()}
    </span>
  );
}

function LoadingState() {
  return <p role="status" aria-live="polite" className="rounded-lg bg-slate-50 p-5 text-slate-600">Loading notices…</p>;
}

function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900">
      <p>{message}</p>
      <button type="button" onClick={onRetry} className="mt-3 min-h-10 rounded-lg border border-red-300 px-4 font-semibold">
        Retry
      </button>
    </div>
  );
}

function Modal({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  useEffect(() => {
    function onKeyDown(event: KeyboardEvent) {
      if (event.key === "Escape") onClose();
    }
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  return (
    <div className="fixed inset-0 z-50 grid place-items-center overflow-y-auto bg-slate-950/50 p-4">
      <section role="dialog" aria-modal="true" aria-label={title} className="my-auto w-full max-w-2xl rounded-2xl bg-white p-5 shadow-xl sm:p-7">
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="min-h-9 min-w-9 rounded-lg text-xl hover:bg-slate-100">×</button>
        </div>
        {children}
      </section>
    </div>
  );
}

function NoticeForm({
  initialValue,
  onSaved,
  onCancel,
}: {
  initialValue?: Notice;
  onSaved: () => void;
  onCancel: () => void;
}) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<NoticeFormValues>({
    resolver: zodResolver(noticeSchema),
    defaultValues: {
      title: initialValue?.title ?? "",
      body: initialValue?.body ?? "",
    },
  });

  async function save(values: NoticeFormValues) {
    setFormError(null);
    const body = { title: values.title.trim(), body: values.body.trim() };
    try {
      if (initialValue) await api.put(`/manager/notices/${initialValue.id}`, body);
      else await api.post("/manager/notices", body);
      onSaved();
    } catch (error) {
      let mapped = false;
      if (error instanceof ApiError) {
        for (const fieldError of error.fieldErrors) {
          if (fieldError.field === "title" || fieldError.field === "body") {
            setError(fieldError.field, { type: "server", message: fieldError.message });
            mapped = true;
          }
        }
      }
      if (!mapped) setFormError(messageFrom(error));
    }
  }

  return (
    <form onSubmit={handleSubmit(save)} className="space-y-4">
      <div>
        <label htmlFor="notice-title" className="mb-1 block text-sm font-medium text-slate-800">
          Title <span aria-hidden="true">*</span>
        </label>
        <input
          id="notice-title"
          autoFocus
          required
          maxLength={150}
          aria-invalid={Boolean(errors.title)}
          aria-describedby={errors.title ? "notice-title-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
          {...register("title")}
        />
        {errors.title?.message && <p id="notice-title-error" role="alert" className="mt-1 text-sm text-red-700">{errors.title.message}</p>}
      </div>
      <div>
        <label htmlFor="notice-body" className="mb-1 block text-sm font-medium text-slate-800">
          Body <span aria-hidden="true">*</span>
        </label>
        <textarea
          id="notice-body"
          required
          maxLength={4000}
          rows={8}
          aria-invalid={Boolean(errors.body)}
          aria-describedby={errors.body ? "notice-body-error" : undefined}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
          {...register("body")}
        />
        {errors.body?.message && <p id="notice-body-error" role="alert" className="mt-1 text-sm text-red-700">{errors.body.message}</p>}
      </div>
      {formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}
      <div className="flex flex-wrap justify-end gap-3">
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium hover:bg-slate-50">Cancel</button>
        <button type="submit" disabled={isSubmitting} className="min-h-11 rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
          {isSubmitting ? "Saving…" : initialValue ? "Save changes" : "Create draft"}
        </button>
      </div>
    </form>
  );
}

function ConfirmDialog({
  notice,
  nextStatus,
  error,
  busy,
  onCancel,
  onConfirm,
}: {
  notice: Notice;
  nextStatus: "PUBLISHED" | "ARCHIVED";
  error: string | null;
  busy: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  const title = nextStatus === "PUBLISHED" ? "Publish this notice?" : "Archive this notice?";
  const message = nextStatus === "PUBLISHED"
    ? "It will appear on the public home page."
    : "It cannot be republished.";

  return (
    <Modal title={title} onClose={onCancel}>
      <p className="font-semibold text-slate-900">{notice.title}</p>
      <p className="mt-2 text-slate-700">{message}</p>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium">Cancel</button>
        <button type="button" disabled={busy} onClick={onConfirm} className="min-h-11 rounded-lg bg-teal-700 px-4 font-semibold text-white disabled:opacity-60">
          {busy ? "Updating…" : nextStatus === "PUBLISHED" ? "Publish notice" : "Archive notice"}
        </button>
      </div>
    </Modal>
  );
}

type ListResult = {
  key: string;
  page?: PageResponse<Notice>;
  error?: string;
};

/** Manages notice drafts, publication, and archival without deleting notice history. */
export default function ManagerNoticesPage() {
  const [status, setStatus] = useState<StatusFilter>("ALL");
  const [page, setPage] = useState(0);
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<ListResult>({ key: "" });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Notice | undefined>();
  const [confirmTarget, setConfirmTarget] = useState<{ notice: Notice; status: "PUBLISHED" | "ARCHIVED" } | null>(null);
  const [confirmError, setConfirmError] = useState<string | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const size = 20;
  const params = new URLSearchParams({ page: String(page), size: String(size) });
  if (status !== "ALL") params.set("status", status);
  const query = params.toString();
  const requestKey = `${query}|${attempt}`;

  useEffect(() => {
    let active = true;
    api.get<PageResponse<Notice>>(`/manager/notices?${query}`)
      .then((response) => {
        if (active) setResult({ key: requestKey, page: response });
      })
      .catch((error: unknown) => {
        if (active) setResult({ key: requestKey, error: messageFrom(error) });
      });
    return () => { active = false; };
  }, [query, requestKey]);

  const loading = result.key !== requestKey;
  const data = result.key === requestKey ? result.page : undefined;
  const listError = result.key === requestKey ? result.error : undefined;

  function reload(resetPage = false) {
    if (resetPage) setPage(0);
    setAttempt((value) => value + 1);
  }

  function openForm(notice?: Notice) {
    setEditing(notice);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(undefined);
  }

  async function changeStatus() {
    if (!confirmTarget) return;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      await api.patch(`/manager/notices/${confirmTarget.notice.id}/status`, { status: confirmTarget.status });
      setConfirmTarget(null);
      reload();
    } catch (error) {
      setConfirmError(messageFrom(error));
    } finally {
      setConfirmBusy(false);
    }
  }

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">Manager</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Hospital notices</h1>
          <p className="mt-2 text-slate-600">Create drafts, publish updates, and archive older notices.</p>
        </div>
        <button type="button" onClick={() => openForm()} className="min-h-11 rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800">
          Add notice
        </button>
      </header>

      <div className="mb-5 max-w-xs">
        <label htmlFor="notice-status-filter" className="mb-1 block text-sm font-medium text-slate-800">Filter by status</label>
        <select
          id="notice-status-filter"
          value={status}
          onChange={(event) => {
            const value = event.currentTarget.value;
            if (value === "ALL" || value === "DRAFT" || value === "PUBLISHED" || value === "ARCHIVED") {
              setStatus(value);
              setPage(0);
            }
          }}
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base"
        >
          <option value="ALL">All statuses</option>
          <option value="DRAFT">Draft</option>
          <option value="PUBLISHED">Published</option>
          <option value="ARCHIVED">Archived</option>
        </select>
      </div>

      {loading ? (
        <LoadingState />
      ) : listError ? (
        <ErrorState message={listError} onRetry={() => reload()} />
      ) : data ? (
        <>
          <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
            <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
              <thead className="bg-slate-50 text-slate-700">
                <tr>
                  {["Title", "Status", "Published", "Notice", "Actions"].map((heading) => (
                    <th key={heading} scope="col" className="px-4 py-3 font-semibold">{heading}</th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {data.content.length === 0 ? (
                  <tr><td colSpan={5} className="px-4 py-8 text-center text-slate-600">No notices match this status.</td></tr>
                ) : data.content.map((notice) => (
                  <tr key={notice.id} className="align-top">
                    <td className="min-w-48 px-4 py-3 font-medium text-slate-900">{notice.title}</td>
                    <td className="whitespace-nowrap px-4 py-3"><StatusBadge status={notice.status} /></td>
                    <td className="whitespace-nowrap px-4 py-3">{formatDate(notice.publishedAt)}</td>
                    <td className="min-w-64 max-w-xl px-4 py-3">
                      <p className="whitespace-pre-line text-slate-700">{notice.body}</p>
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex min-w-40 flex-wrap gap-2">
                        <button type="button" onClick={() => openForm(notice)} className="min-h-9 rounded-lg border border-slate-300 px-3 font-medium hover:bg-slate-50">
                          Edit
                        </button>
                        {notice.status === "DRAFT" && (
                          <button
                            type="button"
                            onClick={() => { setConfirmError(null); setConfirmTarget({ notice, status: "PUBLISHED" }); }}
                            className="min-h-9 rounded-lg border border-emerald-200 px-3 font-medium text-emerald-900 hover:bg-emerald-50"
                          >
                            Publish
                          </button>
                        )}
                        {notice.status === "PUBLISHED" && (
                          <button
                            type="button"
                            onClick={() => { setConfirmError(null); setConfirmTarget({ notice, status: "ARCHIVED" }); }}
                            className="min-h-9 rounded-lg border border-amber-200 px-3 font-medium text-amber-900 hover:bg-amber-50"
                          >
                            Archive
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {data.totalPages > 1 && (
            <nav aria-label="Notice pages" className="mt-6 flex items-center justify-center gap-4">
              <button type="button" disabled={data.page <= 0} onClick={() => setPage((value) => Math.max(0, value - 1))} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium disabled:opacity-50">
                Previous
              </button>
              <span aria-live="polite" className="text-sm text-slate-700">Page {data.page + 1} of {data.totalPages}</span>
              <button type="button" disabled={data.page + 1 >= data.totalPages} onClick={() => setPage((value) => Math.min(data.totalPages - 1, value + 1))} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium disabled:opacity-50">
                Next
              </button>
            </nav>
          )}
        </>
      ) : (
        <LoadingState />
      )}

      {formOpen && (
        <Modal title={editing ? "Edit notice" : "Create notice"} onClose={closeForm}>
          <NoticeForm
            key={editing?.id ?? "new"}
            initialValue={editing}
            onCancel={closeForm}
            onSaved={() => { closeForm(); reload(true); }}
          />
        </Modal>
      )}
      {confirmTarget && (
        <ConfirmDialog
          notice={confirmTarget.notice}
          nextStatus={confirmTarget.status}
          error={confirmError}
          busy={confirmBusy}
          onCancel={() => setConfirmTarget(null)}
          onConfirm={() => void changeStatus()}
        />
      )}
    </main>
  );
}
