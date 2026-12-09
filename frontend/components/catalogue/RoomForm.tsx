"use client";

import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";
import { z } from "zod";
import { ApiError, api } from "@/lib/api";

type Room = {
  id: number;
  code: string;
  name: string;
  floor: string | null;
  active: boolean;
};

const roomSchema = z.object({
  code: z.string().trim().min(1, "Enter a room code.").max(20, "Use 20 characters or fewer."),
  name: z.string().trim().min(2, "Enter at least 2 characters.").max(80, "Use 80 characters or fewer."),
  floor: z.string().trim().max(20, "Use 20 characters or fewer."),
});

type RoomFormValues = z.infer<typeof roomSchema>;

type RoomFormProps = {
  initialValue?: Room;
  onSaved: () => void;
  onCancel: () => void;
};

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed. Please try again.";
}

/** Validates and saves a room, mapping API field errors to the form. */
export function RoomForm({ initialValue, onSaved, onCancel }: RoomFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<RoomFormValues>({
    resolver: zodResolver(roomSchema),
    defaultValues: {
      code: initialValue?.code ?? "",
      name: initialValue?.name ?? "",
      floor: initialValue?.floor ?? "",
    },
  });

  async function save(values: RoomFormValues) {
    setFormError(null);
    const body = {
      code: values.code.trim(),
      name: values.name.trim(),
      floor: values.floor.trim() || null,
    };

    try {
      if (initialValue) {
        await api.put(`/manager/rooms/${initialValue.id}`, body);
      } else {
        await api.post("/manager/rooms", body);
      }
      onSaved();
    } catch (error) {
      let mapped = false;
      if (error instanceof ApiError) {
        for (const fieldError of error.fieldErrors) {
          if (fieldError.field === "code" || fieldError.field === "name" || fieldError.field === "floor") {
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
        <label htmlFor="room-code" className="mb-1 block text-sm font-medium text-slate-800">
          Code <span aria-hidden="true">*</span>
        </label>
        <input
          id="room-code"
          autoFocus
          required
          maxLength={20}
          aria-invalid={Boolean(errors.code)}
          aria-describedby={errors.code ? "room-code-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
          {...register("code")}
        />
        {errors.code?.message && <p id="room-code-error" role="alert" className="mt-1 text-sm text-red-700">{errors.code.message}</p>}
      </div>
      <div>
        <label htmlFor="room-name" className="mb-1 block text-sm font-medium text-slate-800">
          Name <span aria-hidden="true">*</span>
        </label>
        <input
          id="room-name"
          required
          maxLength={80}
          aria-invalid={Boolean(errors.name)}
          aria-describedby={errors.name ? "room-name-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
          {...register("name")}
        />
        {errors.name?.message && <p id="room-name-error" role="alert" className="mt-1 text-sm text-red-700">{errors.name.message}</p>}
      </div>
      <div>
        <label htmlFor="room-floor" className="mb-1 block text-sm font-medium text-slate-800">Floor</label>
        <input
          id="room-floor"
          maxLength={20}
          aria-invalid={Boolean(errors.floor)}
          aria-describedby={errors.floor ? "room-floor-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
          {...register("floor")}
        />
        {errors.floor?.message && <p id="room-floor-error" role="alert" className="mt-1 text-sm text-red-700">{errors.floor.message}</p>}
      </div>
      {formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium text-slate-800 hover:bg-slate-50">
          Cancel
        </button>
        <button type="submit" disabled={isSubmitting} className="min-h-11 rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
          {isSubmitting ? "Saving…" : initialValue ? "Save changes" : "Add room"}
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
      <section role="dialog" aria-modal="true" aria-label={title} className="my-auto w-full max-w-lg rounded-2xl bg-white p-5 shadow-xl sm:p-7">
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
  room,
  nextActive,
  busy,
  error,
  onCancel,
  onConfirm,
}: {
  room: Room;
  nextActive: boolean;
  busy: boolean;
  error: string | null;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal title={`${nextActive ? "Activate" : "Deactivate"} room?`} onClose={onCancel}>
      <p className="text-slate-700">
        {nextActive ? "Activate" : "Deactivate"} <strong>{room.code} — {room.name}</strong>?
      </p>
      {error && <p role="alert" className="mt-3 text-sm text-red-700">{error}</p>}
      <div className="mt-6 flex justify-end gap-3">
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium">
          Keep current status
        </button>
        <button type="button" disabled={busy} onClick={onConfirm} className="min-h-11 rounded-lg bg-teal-700 px-4 font-semibold text-white disabled:opacity-60">
          {busy ? "Updating…" : `Confirm ${nextActive ? "activation" : "deactivation"}`}
        </button>
      </div>
    </Modal>
  );
}

type ListResult = {
  attempt: number;
  items?: Room[];
  error?: string;
};

function getItems(response: Room[] | { content: Room[] }): Room[] {
  return Array.isArray(response) ? response : response.content;
}

/** Provides manager CRUD and status controls for rooms. */
export function RoomManager() {
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<ListResult>({ attempt: -1 });
  const [formOpen, setFormOpen] = useState(false);
  const [editing, setEditing] = useState<Room | undefined>();
  const [confirmTarget, setConfirmTarget] = useState<{ room: Room; active: boolean } | null>(null);
  const [confirmBusy, setConfirmBusy] = useState(false);
  const [confirmError, setConfirmError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    api.get<Room[] | { content: Room[] }>("/manager/rooms")
      .then((response) => {
        if (active) setResult({ attempt, items: getItems(response) });
      })
      .catch((error: unknown) => {
        if (active) setResult({ attempt, error: messageFrom(error) });
      });
    return () => { active = false; };
  }, [attempt]);

  const loading = result.attempt !== attempt;
  const rooms = result.attempt === attempt ? result.items ?? [] : [];
  const listError = result.attempt === attempt ? result.error : undefined;

  async function updateStatus() {
    if (!confirmTarget) return;
    setConfirmBusy(true);
    setConfirmError(null);
    try {
      await api.patch(`/manager/rooms/${confirmTarget.room.id}/status`, {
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

  function openForm(room?: Room) {
    setEditing(room);
    setFormOpen(true);
  }

  function closeForm() {
    setFormOpen(false);
    setEditing(undefined);
  }

  const columns: Column<Room>[] = [
    { key: "code", heading: "Code", render: (room) => room.code },
    { key: "name", heading: "Name", render: (room) => room.name },
    { key: "floor", heading: "Floor", render: (room) => room.floor || "—" },
    {
      key: "active",
      heading: "Status",
      render: (room) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${room.active ? "bg-emerald-100 text-emerald-900" : "bg-slate-100 text-slate-700"}`}>
          {room.active ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      heading: "Actions",
      render: (room) => (
        <div className="flex flex-wrap gap-2">
          <button type="button" onClick={() => openForm(room)} className="min-h-9 rounded-lg border border-slate-300 px-3 font-medium hover:bg-slate-50">
            Edit
          </button>
          <button
            type="button"
            onClick={() => { setConfirmError(null); setConfirmTarget({ room, active: !room.active }); }}
            className="min-h-9 rounded-lg border border-slate-300 px-3 font-medium hover:bg-slate-50"
          >
            {room.active ? "Deactivate" : "Activate"}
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
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Rooms</h1>
          <p className="mt-2 text-slate-600">Manage the hospital’s clinic rooms.</p>
        </div>
        <button type="button" onClick={() => openForm()} className="min-h-11 rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800">
          Add room
        </button>
      </header>

      {loading ? (
        <p role="status" aria-live="polite" className="rounded-lg bg-slate-50 p-5 text-slate-600">Loading rooms…</p>
      ) : listError ? (
        <div role="alert" className="rounded-xl border border-red-200 bg-red-50 p-5 text-red-900">
          <p>{listError}</p>
          <button type="button" onClick={() => setAttempt((value) => value + 1)} className="mt-3 min-h-10 rounded-lg border border-red-300 px-4 font-semibold">
            Retry
          </button>
        </div>
      ) : (
        <DataTable rows={rooms} columns={columns} emptyMessage="No rooms have been added yet." />
      )}

      {formOpen && (
        <Modal title={editing ? "Edit room" : "Add room"} onClose={closeForm}>
          <RoomForm
            key={editing?.id ?? "new"}
            initialValue={editing}
            onCancel={closeForm}
            onSaved={() => { closeForm(); setAttempt((value) => value + 1); }}
          />
        </Modal>
      )}
      {confirmTarget && (
        <ConfirmDialog
          room={confirmTarget.room}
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
