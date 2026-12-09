"use client";

import type { FormEvent } from "react";
import { useState } from "react";
import type { SessionType, Specialisation } from "@/lib/types/catalogue";

export type DoctorFilterValues = {
  name: string;
  specialisationId: string;
  date: string;
  type: "" | SessionType;
};

type DoctorSearchFiltersProps = {
  specialisations: Specialisation[];
  specialisationsLoading: boolean;
  specialisationsError: string | null;
  initialValues: DoctorFilterValues;
  onApply: (values: DoctorFilterValues) => void;
  onRetrySpecialisations: () => void;
};

/** Search form for the public doctor directory; submitted values are reflected in the URL. */
export function DoctorSearchFilters({
  specialisations,
  specialisationsLoading,
  specialisationsError,
  initialValues,
  onApply,
  onRetrySpecialisations,
}: DoctorSearchFiltersProps) {
  const [values, setValues] = useState(initialValues);

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    onApply(values);
  }

  return (
    <form onSubmit={submit} className="grid gap-4 rounded-xl border border-slate-200 bg-white p-4 shadow-sm sm:grid-cols-2 lg:grid-cols-5">
      <label className="grid gap-1.5 text-sm font-medium text-slate-700">
        Doctor name
        <input
          type="search"
          value={values.name}
          onChange={(event) => setValues({ ...values, name: event.currentTarget.value })}
          placeholder="Name or keyword"
          className="min-h-11 rounded-lg border border-slate-300 px-3 text-base"
        />
      </label>
      <label className="grid gap-1.5 text-sm font-medium text-slate-700">
        Specialisation
        <select
          value={values.specialisationId}
          onChange={(event) =>
            setValues({ ...values, specialisationId: event.currentTarget.value })
          }
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-base"
        >
          <option value="">Any specialisation</option>
          {specialisations.map((specialisation) => (
            <option key={specialisation.id} value={specialisation.id}>
              {specialisation.name}
            </option>
          ))}
        </select>
        {specialisationsLoading && <span role="status" className="text-xs text-slate-500">Loading specialisations…</span>}
        {specialisationsError && (
          <span className="text-xs text-red-700">
            {specialisationsError}{" "}
            <button
              type="button"
              onClick={onRetrySpecialisations}
              className="font-semibold underline underline-offset-2"
            >
              Retry
            </button>
          </span>
        )}
      </label>
      <label className="grid gap-1.5 text-sm font-medium text-slate-700">
        Date
        <input
          type="date"
          value={values.date}
          onChange={(event) => setValues({ ...values, date: event.currentTarget.value })}
          className="min-h-11 rounded-lg border border-slate-300 px-3 text-base"
        />
      </label>
      <label className="grid gap-1.5 text-sm font-medium text-slate-700">
        Session type
        <select
          value={values.type}
          onChange={(event) => {
            const type = event.currentTarget.value;
            if (type === "" || type === "PHYSICAL" || type === "ONLINE") {
              setValues({ ...values, type });
            }
          }}
          className="min-h-11 rounded-lg border border-slate-300 bg-white px-3 text-base"
        >
          <option value="">Any type</option>
          <option value="PHYSICAL">Physical</option>
          <option value="ONLINE">Online</option>
        </select>
      </label>
      <div className="flex items-end gap-3">
        <button
          type="submit"
          className="min-h-11 flex-1 rounded-lg bg-teal-700 px-4 font-semibold text-white hover:bg-teal-800 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
        >
          Apply filters
        </button>
        <button
          type="button"
          onClick={() =>
            onApply({ name: "", specialisationId: "", date: "", type: "" })
          }
          className="min-h-11 rounded-lg border border-slate-300 px-3 font-medium text-slate-700 hover:bg-slate-50"
        >
          Clear
        </button>
      </div>
    </form>
  );
}
