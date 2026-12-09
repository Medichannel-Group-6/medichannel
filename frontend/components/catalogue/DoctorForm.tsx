"use client";

import Link from "next/link";
import type { ReactNode } from "react";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm, useWatch } from "react-hook-form";
import { z } from "zod";
import { ApiError, api } from "@/lib/api";

type Specialisation = {
  id: number;
  name: string;
};

type ManagerDoctor = {
  id: number;
  userId: number;
  fullName: string;
  slmcRegNo: string;
  specialisationId: number;
  specialisationName: string;
  qualifications: string;
  fee: number;
  bio: string | null;
  active: boolean;
};

type DoctorAccount = {
  id?: number;
  userId?: number;
  displayName?: string | null;
  email?: string | null;
};

const doctorSchema = z.object({
  fullName: z.string().trim().min(2, "Enter at least 2 characters.").max(120, "Use 120 characters or fewer."),
  slmcRegNo: z.string().trim().min(1, "Enter the SLMC registration number.").max(20, "Use 20 characters or fewer."),
  specialisationId: z.string().regex(/^[1-9]\d*$/, "Choose a specialisation."),
  qualifications: z.string().trim().min(2, "Enter the doctor's qualifications.").max(255, "Use 255 characters or fewer."),
  fee: z.number().finite("Enter a valid fee.").min(0, "Fee cannot be negative."),
  bio: z.string().max(1000, "Use 1,000 characters or fewer."),
});

type DoctorFormValues = z.infer<typeof doctorSchema>;

type DoctorFormProps = {
  initialValue?: ManagerDoctor;
  userId?: number;
  specialisations: Specialisation[];
  onSaved: () => void;
  onCancel: () => void;
};

function messageFrom(error: unknown): string {
  return error instanceof Error ? error.message : "The request could not be completed. Please try again.";
}

function asItems<T>(response: T[] | { content: T[] }): T[] {
  return Array.isArray(response) ? response : response.content;
}

async function loadSpecialisations(): Promise<Specialisation[]> {
  const response = await api.get<Specialisation[] | { content: Specialisation[] }>(
    "/manager/specialisations",
  );
  return asItems(response);
}

function LoadingState({ message }: { message: string }) {
  return <p role="status" aria-live="polite" className="rounded-lg bg-slate-50 p-5 text-slate-600">{message}</p>;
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

function EmptyState({ children }: { children: ReactNode }) {
  return (
    <div className="rounded-xl border border-dashed border-slate-300 bg-white p-8 text-center">
      <p className="text-slate-700">{children}</p>
    </div>
  );
}

/** Creates or updates a doctor profile and maps server validation errors to its fields. */
export function DoctorForm({
  initialValue,
  userId,
  specialisations,
  onSaved,
  onCancel,
}: DoctorFormProps) {
  const [formError, setFormError] = useState<string | null>(null);
  const {
    control,
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm<DoctorFormValues>({
    resolver: zodResolver(doctorSchema),
    defaultValues: {
      fullName: initialValue?.fullName ?? "",
      slmcRegNo: initialValue?.slmcRegNo ?? "",
      specialisationId: initialValue ? String(initialValue.specialisationId) : "",
      qualifications: initialValue?.qualifications ?? "",
      fee: initialValue ? Number(initialValue.fee) : 0,
      bio: initialValue?.bio ?? "",
    },
  });
  const bioLength = (useWatch({ control, name: "bio" }) ?? "").length;

  async function save(values: DoctorFormValues) {
    setFormError(null);
    const body = {
      ...(userId === undefined ? {} : { userId }),
      fullName: values.fullName.trim(),
      slmcRegNo: values.slmcRegNo.trim(),
      specialisationId: Number(values.specialisationId),
      qualifications: values.qualifications.trim(),
      fee: values.fee,
      bio: values.bio.trim() || null,
    };

    try {
      if (initialValue) {
        await api.put(`/manager/doctors/${initialValue.id}`, body);
      } else {
        await api.post("/manager/doctors", body);
      }
      onSaved();
    } catch (error) {
      let mapped = false;
      if (error instanceof ApiError) {
        for (const fieldError of error.fieldErrors) {
          if (
            fieldError.field === "fullName" ||
            fieldError.field === "slmcRegNo" ||
            fieldError.field === "specialisationId" ||
            fieldError.field === "qualifications" ||
            fieldError.field === "fee" ||
            fieldError.field === "bio"
          ) {
            setError(fieldError.field, { type: "server", message: fieldError.message });
            mapped = true;
          }
        }
        if (error.code === "SLMC_TAKEN") {
          setError("slmcRegNo", { type: "server", message: error.message });
          mapped = true;
        }
      }
      if (!mapped) setFormError(messageFrom(error));
    }
  }

  return (
    <form onSubmit={handleSubmit(save)} className="space-y-4 rounded-xl border border-slate-200 bg-white p-5 sm:p-6">
      <div>
        <label htmlFor="doctor-full-name" className="mb-1 block text-sm font-medium text-slate-800">
          Full name <span aria-hidden="true">*</span>
        </label>
        <input
          id="doctor-full-name"
          autoFocus
          required
          maxLength={120}
          aria-invalid={Boolean(errors.fullName)}
          aria-describedby={errors.fullName ? "doctor-full-name-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
          {...register("fullName")}
        />
        {errors.fullName?.message && <p id="doctor-full-name-error" role="alert" className="mt-1 text-sm text-red-700">{errors.fullName.message}</p>}
      </div>

      <div>
        <label htmlFor="doctor-slmc" className="mb-1 block text-sm font-medium text-slate-800">
          SLMC registration number <span aria-hidden="true">*</span>
        </label>
        <input
          id="doctor-slmc"
          required
          maxLength={20}
          aria-invalid={Boolean(errors.slmcRegNo)}
          aria-describedby={errors.slmcRegNo ? "doctor-slmc-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
          {...register("slmcRegNo")}
        />
        {errors.slmcRegNo?.message && <p id="doctor-slmc-error" role="alert" className="mt-1 text-sm text-red-700">{errors.slmcRegNo.message}</p>}
      </div>

      <div>
        <label htmlFor="doctor-specialisation" className="mb-1 block text-sm font-medium text-slate-800">
          Specialisation <span aria-hidden="true">*</span>
        </label>
        <select
          id="doctor-specialisation"
          required
          aria-invalid={Boolean(errors.specialisationId)}
          aria-describedby={errors.specialisationId ? "doctor-specialisation-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base"
          {...register("specialisationId")}
        >
          <option value="">Choose a specialisation</option>
          {specialisations.map((specialisation) => (
            <option key={specialisation.id} value={specialisation.id}>{specialisation.name}</option>
          ))}
        </select>
        {errors.specialisationId?.message && <p id="doctor-specialisation-error" role="alert" className="mt-1 text-sm text-red-700">{errors.specialisationId.message}</p>}
      </div>

      <div>
        <label htmlFor="doctor-qualifications" className="mb-1 block text-sm font-medium text-slate-800">
          Qualifications <span aria-hidden="true">*</span>
        </label>
        <input
          id="doctor-qualifications"
          required
          maxLength={255}
          aria-invalid={Boolean(errors.qualifications)}
          aria-describedby={errors.qualifications ? "doctor-qualifications-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
          {...register("qualifications")}
        />
        {errors.qualifications?.message && <p id="doctor-qualifications-error" role="alert" className="mt-1 text-sm text-red-700">{errors.qualifications.message}</p>}
      </div>

      <div>
        <label htmlFor="doctor-fee" className="mb-1 block text-sm font-medium text-slate-800">
          Consultation fee (LKR) <span aria-hidden="true">*</span>
        </label>
        <input
          id="doctor-fee"
          type="number"
          min="0"
          step="0.01"
          required
          aria-invalid={Boolean(errors.fee)}
          aria-describedby={errors.fee ? "doctor-fee-error" : undefined}
          className="min-h-11 w-full rounded-lg border border-slate-300 px-3 text-base"
          {...register("fee", { valueAsNumber: true })}
        />
        {errors.fee?.message && <p id="doctor-fee-error" role="alert" className="mt-1 text-sm text-red-700">{errors.fee.message}</p>}
      </div>

      <div>
        <label htmlFor="doctor-bio" className="mb-1 block text-sm font-medium text-slate-800">Biography</label>
        <textarea
          id="doctor-bio"
          rows={5}
          maxLength={1000}
          aria-invalid={Boolean(errors.bio)}
          aria-describedby={errors.bio ? "doctor-bio-error doctor-bio-count" : "doctor-bio-count"}
          className="w-full rounded-lg border border-slate-300 px-3 py-2 text-base"
          {...register("bio")}
        />
        <p id="doctor-bio-count" aria-live="polite" className="mt-1 text-right text-xs text-slate-500">
          {bioLength}/1000 characters
        </p>
        {errors.bio?.message && <p id="doctor-bio-error" role="alert" className="mt-1 text-sm text-red-700">{errors.bio.message}</p>}
      </div>

      {formError && <p role="alert" className="text-sm text-red-700">{formError}</p>}
      <div className="flex flex-wrap justify-end gap-3 pt-2">
        <button type="button" onClick={onCancel} className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium text-slate-800 hover:bg-slate-50">
          Cancel
        </button>
        <button type="submit" disabled={isSubmitting} className="min-h-11 rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800 disabled:opacity-60">
          {isSubmitting ? "Saving…" : initialValue ? "Save changes" : "Create doctor profile"}
        </button>
      </div>
    </form>
  );
}

type DoctorColumn = {
  key: string;
  heading: string;
  render: (doctor: ManagerDoctor) => ReactNode;
};

function DataTable({
  rows,
  columns,
  emptyMessage,
}: {
  rows: ManagerDoctor[];
  columns: DoctorColumn[];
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

type DoctorPageResponse = {
  content: ManagerDoctor[];
  page: number;
  size: number;
  totalElements: number;
  totalPages: number;
};

function normalizePage(
  response: ManagerDoctor[] | DoctorPageResponse,
  fallbackPage: number,
): DoctorPageResponse {
  if (!Array.isArray(response)) return response;
  return {
    content: response,
    page: fallbackPage,
    size: response.length,
    totalElements: response.length,
    totalPages: 1,
  };
}

type ListResult = {
  key: string;
  page?: DoctorPageResponse;
  error?: string;
};

type CollectionResult<T> = {
  attempt: number;
  items?: T[];
  error?: string;
};

/** Lists manager doctor profiles with specialisation filtering and pagination. */
export function DoctorDirectory() {
  const [page, setPage] = useState(0);
  const [specialisationId, setSpecialisationId] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<ListResult>({ key: "" });
  const [specialisationAttempt, setSpecialisationAttempt] = useState(0);
  const [specialisationResult, setSpecialisationResult] = useState<CollectionResult<Specialisation>>({
    attempt: -1,
  });
  const [statusError, setStatusError] = useState<string | null>(null);
  const [statusBusyId, setStatusBusyId] = useState<number | null>(null);
  const pageSize = 12;
  const requestKey = `${page}|${specialisationId}|${attempt}`;

  useEffect(() => {
    let active = true;
    const params = new URLSearchParams({ page: String(page), size: String(pageSize) });
    if (specialisationId) params.set("specialisationId", specialisationId);
    api.get<ManagerDoctor[] | DoctorPageResponse>(`/manager/doctors?${params.toString()}`)
      .then((response) => {
        if (active) setResult({ key: requestKey, page: normalizePage(response, page) });
      })
      .catch((error: unknown) => {
        if (active) setResult({ key: requestKey, error: messageFrom(error) });
      });
    return () => { active = false; };
  }, [page, specialisationId, attempt, requestKey]);

  useEffect(() => {
    let active = true;
    loadSpecialisations()
      .then((items) => {
        if (active) setSpecialisationResult({ attempt: specialisationAttempt, items });
      })
      .catch((error: unknown) => {
        if (active) setSpecialisationResult({ attempt: specialisationAttempt, error: messageFrom(error) });
      });
    return () => { active = false; };
  }, [specialisationAttempt]);

  const loading = result.key !== requestKey;
  const specialisationsLoading = specialisationResult.attempt !== specialisationAttempt;
  const specialisations = specialisationResult.attempt === specialisationAttempt
    ? specialisationResult.items ?? []
    : [];
  const listError = result.key === requestKey ? result.error : undefined;
  const data = result.key === requestKey ? result.page : undefined;

  async function toggleActive(doctor: ManagerDoctor) {
    setStatusBusyId(doctor.id);
    setStatusError(null);
    try {
      await api.patch(`/manager/doctors/${doctor.id}/status`, { active: !doctor.active });
      setAttempt((value) => value + 1);
    } catch (error) {
      setStatusError(messageFrom(error));
    } finally {
      setStatusBusyId(null);
    }
  }

  const columns: DoctorColumn[] = [
    { key: "name", heading: "Name", render: (doctor) => doctor.fullName },
    { key: "slmc", heading: "SLMC", render: (doctor) => doctor.slmcRegNo },
    { key: "specialisation", heading: "Specialisation", render: (doctor) => doctor.specialisationName },
    {
      key: "fee",
      heading: "Fee",
      render: (doctor) => `Rs. ${new Intl.NumberFormat("en-LK", { minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(Number(doctor.fee))}`,
    },
    {
      key: "active",
      heading: "Status",
      render: (doctor) => (
        <span className={`rounded-full px-2.5 py-1 text-xs font-semibold ${doctor.active ? "bg-emerald-100 text-emerald-900" : "bg-slate-100 text-slate-700"}`}>
          {doctor.active ? "Active" : "Inactive"}
        </span>
      ),
    },
    {
      key: "actions",
      heading: "Actions",
      render: (doctor) => (
        <div className="flex flex-wrap gap-2">
          <Link href={`/manager/doctors/${doctor.id}`} className="inline-flex min-h-9 items-center rounded-lg border border-slate-300 px-3 font-medium hover:bg-slate-50">
            Edit
          </Link>
          <button
            type="button"
            disabled={statusBusyId === doctor.id}
            onClick={() => void toggleActive(doctor)}
            className="min-h-9 rounded-lg border border-slate-300 px-3 font-medium hover:bg-slate-50 disabled:opacity-60"
          >
            {statusBusyId === doctor.id ? "Updating…" : doctor.active ? "Deactivate" : "Activate"}
          </button>
        </div>
      ),
    },
  ];

  return (
    <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8 sm:px-6">
      <header className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-teal-800">Manager</p>
          <h1 className="mt-1 text-3xl font-bold text-slate-900">Doctors</h1>
          <p className="mt-2 text-slate-600">Manage doctor profiles linked to staff accounts.</p>
        </div>
        <Link href="/manager/doctors/new" className="inline-flex min-h-11 items-center rounded-lg bg-teal-700 px-5 font-semibold text-white hover:bg-teal-800">
          Add doctor profile
        </Link>
      </header>

      <div className="mb-5 max-w-sm">
        <label htmlFor="doctor-specialisation-filter" className="mb-1 block text-sm font-medium text-slate-800">
          Filter by specialisation
        </label>
        <select
          id="doctor-specialisation-filter"
          value={specialisationId}
          onChange={(event) => { setSpecialisationId(event.currentTarget.value); setPage(0); }}
          disabled={specialisationsLoading}
          className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base disabled:bg-slate-100"
        >
          <option value="">All specialisations</option>
          {specialisations.map((specialisation) => (
            <option key={specialisation.id} value={specialisation.id}>{specialisation.name}</option>
          ))}
        </select>
        {specialisationResult.attempt === specialisationAttempt && specialisationResult.error && (
          <p role="alert" className="mt-2 text-sm text-red-700">
            {specialisationResult.error}{" "}
            <button type="button" onClick={() => setSpecialisationAttempt((value) => value + 1)} className="font-semibold underline">
              Retry
            </button>
          </p>
        )}
      </div>

      {statusError && <p role="alert" className="mb-4 rounded-lg border border-red-200 bg-red-50 p-4 text-red-900">{statusError}</p>}
      {loading ? (
        <LoadingState message="Loading doctor profiles…" />
      ) : listError ? (
        <ErrorState message={listError} onRetry={() => setAttempt((value) => value + 1)} />
      ) : data ? (
        <>
          <p className="mb-3 text-sm text-slate-600">
            {data.totalElements} {data.totalElements === 1 ? "doctor profile" : "doctor profiles"}
          </p>
          <DataTable rows={data.content} columns={columns} emptyMessage="No doctor profiles match this filter." />
          {data.totalPages > 1 && (
            <nav aria-label="Doctor profile pages" className="mt-6 flex items-center justify-center gap-4">
              <button
                type="button"
                disabled={data.page <= 0}
                onClick={() => setPage((value) => Math.max(0, value - 1))}
                className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium disabled:opacity-50"
              >
                Previous
              </button>
              <span aria-live="polite" className="text-sm text-slate-700">Page {data.page + 1} of {data.totalPages}</span>
              <button
                type="button"
                disabled={data.page + 1 >= data.totalPages}
                onClick={() => setPage((value) => Math.min(data.totalPages - 1, value + 1))}
                className="min-h-11 rounded-lg border border-slate-300 px-4 font-medium disabled:opacity-50"
              >
                Next
              </button>
            </nav>
          )}
        </>
      ) : (
        <LoadingState message="Loading doctor profiles…" />
      )}
    </main>
  );
}

type NewDoctorResult = {
  attempt: number;
  accounts?: DoctorAccount[];
  specialisations?: Specialisation[];
  error?: string;
};

function accountUserId(account: DoctorAccount): number | undefined {
  if (typeof account.userId === "number") return account.userId;
  if (typeof account.id === "number") return account.id;
  return undefined;
}

function accountLabel(account: DoctorAccount): string {
  const label = account.displayName?.trim();
  const email = account.email?.trim();
  if (label && email) return `${label} (${email})`;
  if (label || email) return label || email || "";
  const id = accountUserId(account);
  return id === undefined ? "Doctor account" : `Doctor account #${id}`;
}

/** Loads an unlinked doctor account and then presents the profile form. */
export function NewDoctorManager() {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<NewDoctorResult>({ attempt: -1 });
  const [selectedUserId, setSelectedUserId] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<DoctorAccount[] | { content: DoctorAccount[] }>("/manager/doctor-accounts/unlinked"),
      loadSpecialisations(),
    ])
      .then(([accountsResponse, specialisations]) => {
        if (active) {
          setResult({
            attempt,
            accounts: asItems(accountsResponse),
            specialisations,
          });
        }
      })
      .catch((error: unknown) => {
        if (active) setResult({ attempt, error: messageFrom(error) });
      });
    return () => { active = false; };
  }, [attempt]);

  const loading = result.attempt !== attempt;
  const accounts = result.attempt === attempt ? result.accounts ?? [] : [];
  const specialisations = result.attempt === attempt ? result.specialisations ?? [] : [];
  const error = result.attempt === attempt ? result.error : undefined;
  const selectedAccount = accounts.find((account) => String(accountUserId(account)) === selectedUserId);

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/manager/doctors" className="font-semibold text-teal-800 underline-offset-4 hover:underline">
        Back to doctors
      </Link>
      <h1 className="mt-4 text-3xl font-bold text-slate-900">Add doctor profile</h1>
      <p className="mt-2 text-slate-600">Link the profile to an existing doctor staff account.</p>

      {loading ? (
        <div className="mt-6"><LoadingState message="Loading unlinked doctor accounts…" /></div>
      ) : error ? (
        <div className="mt-6"><ErrorState message={error} onRetry={() => setAttempt((value) => value + 1)} /></div>
      ) : accounts.length === 0 ? (
        <div className="mt-6">
          <EmptyState>
            No unlinked doctor accounts are available. Ask an administrator to create a doctor account before adding a profile.
          </EmptyState>
        </div>
      ) : (
        <>
          <div className="mt-6">
            <label htmlFor="doctor-account" className="mb-1 block text-sm font-medium text-slate-800">
              Doctor account <span aria-hidden="true">*</span>
            </label>
            <select
              id="doctor-account"
              value={selectedUserId}
              onChange={(event) => setSelectedUserId(event.currentTarget.value)}
              className="min-h-11 w-full rounded-lg border border-slate-300 bg-white px-3 text-base"
            >
              <option value="">Choose a doctor account</option>
              {accounts.map((account) => {
                const id = accountUserId(account);
                return id === undefined ? null : (
                  <option key={id} value={id}>{accountLabel(account)}</option>
                );
              })}
            </select>
          </div>
          {selectedAccount && specialisations.length === 0 ? (
            <div className="mt-5">
              <ErrorState
                message="No specialisations are available. Add a specialisation before creating a doctor profile."
                onRetry={() => setAttempt((value) => value + 1)}
              />
            </div>
          ) : selectedAccount ? (
            <div className="mt-5">
              <DoctorForm
                key={selectedUserId}
                userId={Number(selectedUserId)}
                specialisations={specialisations}
                onCancel={() => router.push("/manager/doctors")}
                onSaved={() => router.push("/manager/doctors")}
              />
            </div>
          ) : null}
        </>
      )}
    </main>
  );
}

type EditDoctorResult = {
  attempt: number;
  doctor?: ManagerDoctor;
  specialisations?: Specialisation[];
  error?: string;
};

/** Loads an existing profile and supplies its values to the edit form. */
export function EditDoctorManager({ id }: { id: string }) {
  const router = useRouter();
  const [attempt, setAttempt] = useState(0);
  const [result, setResult] = useState<EditDoctorResult>({ attempt: -1 });

  useEffect(() => {
    let active = true;
    Promise.all([
      api.get<ManagerDoctor>(`/manager/doctors/${encodeURIComponent(id)}`),
      loadSpecialisations(),
    ])
      .then(([doctor, specialisations]) => {
        if (active) setResult({ attempt, doctor, specialisations });
      })
      .catch((error: unknown) => {
        if (active) setResult({ attempt, error: messageFrom(error) });
      });
    return () => { active = false; };
  }, [id, attempt]);

  const loading = result.attempt !== attempt;
  const error = result.attempt === attempt ? result.error : undefined;
  const doctor = result.attempt === attempt ? result.doctor : undefined;
  const specialisations = result.attempt === attempt ? result.specialisations ?? [] : [];

  return (
    <main className="mx-auto w-full max-w-3xl flex-1 px-4 py-8 sm:px-6">
      <Link href="/manager/doctors" className="font-semibold text-teal-800 underline-offset-4 hover:underline">
        Back to doctors
      </Link>
      <h1 className="mt-4 text-3xl font-bold text-slate-900">Edit doctor profile</h1>
      <div className="mt-6">
        {loading ? (
          <LoadingState message="Loading doctor profile…" />
        ) : error ? (
          <ErrorState message={error} onRetry={() => setAttempt((value) => value + 1)} />
        ) : doctor && specialisations.length > 0 ? (
          <DoctorForm
            key={doctor.id}
            initialValue={doctor}
            specialisations={specialisations}
            onCancel={() => router.push("/manager/doctors")}
            onSaved={() => router.push("/manager/doctors")}
          />
        ) : (
          <ErrorState
            message="No specialisations are available. Add a specialisation before editing this doctor profile."
            onRetry={() => setAttempt((value) => value + 1)}
          />
        )}
      </div>
    </main>
  );
}
