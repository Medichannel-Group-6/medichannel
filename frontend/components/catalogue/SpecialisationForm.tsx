"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ApiError, api } from "@/lib/api";

type Specialisation = {
  id: number;
  name: string;
  description: string | null;
  active: boolean;
};

const specialisationSchema = z.object({
  name: z.string().trim().min(2, "Enter at least 2 characters.").max(80, "Use 80 characters or fewer."),
  description: z.string().trim().max(255, "Use 255 characters or fewer."),
});

type SpecialisationFormValues = z.infer<typeof specialisationSchema>;

type SpecialisationFormProps = {
  initialValue?: Specialisation;
  onSaved: () => void;
  onCancel: () => void;
};

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed. Please try again.";
}

/** Validates and saves a specialisation, mapping API field errors to the form. */
export function SpecialisationForm({ initialValue, onSaved, onCancel }: SpecialisationFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<SpecialisationFormValues>({
    resolver: zodResolver(specialisationSchema),
    defaultValues: {
      name: initialValue?.name ?? "",
      description: initialValue?.description ?? "",
    },
  });

  async function save(values: SpecialisationFormValues) {
    setFormError(null);
    const body = {
      name: values.name.trim(),
      description: values.description.trim() || null,
    };

    try {
      if (initialValue) {
        await api.put(`/manager/specialisations/${initialValue.id}`, body);
      } else {
        await api.post("/manager/specialisations", body);
      }
      onSaved();
    } catch (error) {
      let mapped = false;
      if (error instanceof ApiError) {
        for (const fieldError of error.fieldErrors) {
          if (fieldError.field === "name" || fieldError.field === "description") {
            setError(fieldError.field, { type: "server", message: fieldError.message });
            mapped = true;
          }
        }
        if (error.code === "NAME_TAKEN") {
          setError("name", { type: "server", message: error.message });
          mapped = true;
        }
      }
      if (!mapped) setFormError(messageFrom(error));
    }
  }

  return (
    <form onSubmit={handleSubmit(save)} className="space-y-4">
      <div>
        <label htmlFor="specialisation-name" className="mb-1 block text-sm font-medium text-slate-800">
          Name <span aria-hidden="true">*</span>
        </label>
        <input
          id="specialisation-name"
          autoFocus
          required
          maxLength={80}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "specialisation-name-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
          {...register("name")}
        />
        {errors.name?.message && (
          <p id="specialisation-name-error" role="alert" className="mt-1 text-sm text-red-700">
            {errors.name.message}
          </p>
        )}
      </div>
      <div>
        <label htmlFor="specialisation-description" className="mb-1 block text-sm font-medium text-slate-800">
          Description
        </label>
        <textarea
          id="specialisation-description"
          rows={3}
          maxLength={255}
          aria-invalid={Boolean(errors.description)}
          aria-describedby={errors.description ? "specialisation-description-error" : undefined}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
          {...register("description")}
        />
        {errors.description?.message && (
          <p id="specialisation-description-error" role="alert" className="mt-1 text-sm text-red-700">
            {errors.description.message}
          </p>
        )}
      </div>
      {formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button
          type="button"
          onClick={onCancel}
          className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium text-slate-800 hover:bg-slate-50"
        >
          Cancel
        </button>
        <button
          type="submit"
          disabled={isSubmitting}
          className="min-h-11 rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800 disabled:opacity-60"
        >
          {isSubmitting ? "Saving…" : initialValue ? "Save changes" : "Add specialisation"}
        </button>
      </div>
    </form>
  );
}

type Column<Row> = {
  key: string;
  heading: string;
  render: (row: Row) => ReactNode;
};

function DataTable<Row extends { id: number }>({
  rows,
  columns,
  emptyMessage,
}: {
  rows: Row[];
  columns: Column<Row>[];
  emptyMessage: string;
}) {
  return (
    <div className="overflow-x-auto rounded-xl border border-slate-200 bg-white">
      <table className="min-w-full divide-y divide-slate-200 text-left text-sm">
        <thead className="bg-slate-50 text-slate-700">
          <tr>{columns.map((column) => <th key={column.key} scope="col" className="px-4 py-3 font-semibold">{column.heading}</th>)}</tr>
        </thead>
        <tbody className="divide-y divide-slate-100">
          {rows.length === 0 ? (
            <tr><td colSpan={columns.length} className="px-4 py-8 text-center text-slate-600">{emptyMessage}</td></tr>
          ) : rows.map((row) => (
            <tr key={row.id} className="align-top">
              {columns.map((column) => <td key={column.key} className="px-4 py-3 text-slate-800">{column.render(row)}</td>)}
            </tr>
          ))}
        </tbody>
      </table>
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
      <section
        role="dialog"
        aria-modal="true"
        aria-label={title}
        className="my-auto w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl sm:p-7"
      >
        <div className="mb-5 flex items-start justify-between gap-4">
          <h2 className="text-xl font-semibold text-slate-900">{title}</h2>
          <button type="button" onClick={onClose} aria-label="Close dialog" className="min-h-9 min-w-9 rounded-lg text-xl hover:bg-slate-100">
            ×
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function ConfirmDialog({
  item,
  nextActive,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  item: Specialisation;
  nextActive: boolean;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal title={`${nextActive ? "Activate" : "Deactivate"} specialisation?`} onClose={onCancel}>
      <p className="text-slate-700">
        {nextActive ? "Activate" : "Deactivate"} <strong>{item.name}</strong>?
      </p>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium">
          Keep current status
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={onConfirm}
          className="min-h-11 rounded-lg bg-teal-700 px-4 font-semibold text-white disabled:opacity-60"
        >
          {busy ? "Updating…" : `Confirm ${nextActive ? "activation" : "deactivation"}`}
        </button>
      </div>
    </Modal>
  );
}

type ListResult = {
  attempt: number;
  items?: Specialisation[];
  error?: string;
};

function getItems(response: Specialisation[] | { content: Specialisation[] }): Specialisation[] {
  return Array.isArray(response) ? response : response.content;
}

/** Provides manager CRUD and status controls for specialisations. */
export function SpecialisationManager() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<ListResult>({ attempt: -1 });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Specialisation | undefined>();
  const [confirmTarget, setConfirmTarget] = useState<{ item: Specialisation; active: boolean } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.get<Specialisation[] | { content: Specialisation[] }>("/manager/specialisations")
      .then((response) => {
        if (active) setResult({ attempt, items: getItems(response) });
      })
      .catch((error: unknown) => {
        if (active) setResult({ attempt, error: messageFrom(error) });
      });
    return () => { active = false; };
  }, [attempt]);

  const loading = result.attempt !== attempt;
  const items = result.attempt === attempt ? result.items ?? [] : [];
  const listError = result.attempt === attempt ? result.error : undefined;

  async function updateStatus() {
    if (!confirmTarget) return;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      await api.patch(`/manager/specialisations/${confirmTarget.item.id}/status`, {
        active: confirmTarget.active,
      });
      setConfirmTarget(null);
      setAttempt((value) => value + 1);
    } catch (error) {
      setConfirmError(messageFrom(error));
    } finally {
      setConfirmBusy(false);
    }
  }

  function openForm(item?: Specialisation) {
    setEditing(item);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(undefined);
  }

  const columns: Column<Specialisation>[] = [
    { key: "name", heading: "Name", render: (item) => item.name },
    { key: "description", heading: "Description", render: (item) => item.description || "—" },
    {
      key: "active",
      heading: "Status",
      render: (item) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${item.active ? "bg-emerald-100 text-emerald-900" : "bg-slate-100 text-slate-700"}`}>
          {item.active ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      heading: "Actions",
      render: (item) => (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => openForm(item)} className="min-h-9 rounded-lg border border-slate-300 px-3 font-medium hover:bg-slate-50">
            Edit
          </button>
          <button
            type="button"
            onClick={() => { setConfirmError(null); setConfirmTarget({ item, active: !item.active }); }}
            className="min-h-9 rounded-lg border border-slate-300 px-3 font-medium hover:bg-slate-50"
          >
            {item.active ? "Deactivate" : "Activate"}
          </button>
        </div>
      ),
    },
  ];

  return (
    <main className="mx-auto w-full max-w-6xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">Manager</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Specialisations</h1>
          <p className="mt-2 text-slate-600">Manage the hospital’s doctor specialisations.</p>
        </div>
        <button type="button" onClick={() => openForm()} className="min-h-11 rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800">
          Add specialisation
        </button>
      </header>

      {loading ? (
        <p role="status" aria-live="polite" className="rounded-lg bg-slate-50 p-5 text-slate-600">Loading specialisations…</p>
      ) : listError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900">
          <p>{listError}</p>
          <button type="button" onClick={() => setAttempt((value) => value + 1)} className="mt-3 min-h-10 rounded-lg border border-red-300 px-4 font-semibold">
            Retry
          </button>
        </div>
      ) : (
        <DataTable rows={items} columns={columns} emptyMessage="No specialisations have been added yet." />
      )}

      {formOpen && (
        <Modal title={editing ? "Edit specialisation" : "Add specialisation"} onClose={closeForm}>
          <SpecialisationForm
            key={editing?.id ?? "new"}
            initialValue={editing}
            onCancel={closeForm}
            onSaved={() => { closeForm(); setAttempt((value) => value + 1); }}
          />
        </Modal>
      )}
      {confirmTarget && (
        <ConfirmDialog
          item={confirmTarget.item}
          nextActive={confirmTarget.active}
          busy={confirmBusy}
          error={confirmError}
          onCancel={() => setConfirmTarget(null)}
          onConfirm={updateStatus}
        />
      )}
    </main>
  );
}
