import Link from "next/link";
import type { PublicDoctor } from "@/lib/types/catalogue";

type DoctorCardProps = {
  doctor: PublicDoctor;
};

function formatLkr(amount: number): string {
  return `Rs. ${new Intl.NumberFormat("en-LK", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)}`;
}

function formatDate(value: string): string {
  const date = new Date(`${value}T00:00:00+05:30`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat("en-LK", {
    dateStyle: "medium",
    timeZone: "Asia/Colombo",
  }).format(date);
}

/** Displays a public doctor profile and links to that doctor's sessions. */
export function DoctorCard({ doctor }: DoctorCardProps) {
  return (
    <article className="flex h-full flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm">
      <p className="text-sm font-semibold text-teal-800">{doctor.specialisationName}</p>
      <h2 className="mt-2 text-xl font-semibold text-slate-900">{doctor.fullName}</h2>
      <p className="mt-2 text-sm text-slate-600">{doctor.qualifications}</p>
      <p className="mt-4 font-semibold text-slate-900">{formatLkr(doctor.fee)}</p>
      <p className="mt-2 text-sm text-slate-700">
        {doctor.averageRating === null
          ? "No ratings yet"
          : `${doctor.averageRating.toFixed(1)} / 5 (${doctor.ratingCount} ${
              doctor.ratingCount === 1 ? "rating" : "ratings"
            })`}
      </p>
      <p className="mt-2 text-sm text-slate-600">
        Next session: {doctor.nextSessionDate ? formatDate(doctor.nextSessionDate) : "Not scheduled"}
      </p>
      <Link
        href={`/sessions?doctorId=${doctor.id}`}
        className="mt-auto inline-flex min-h-11 items-center pt-5 font-semibold text-teal-800 underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700"
      >
        View sessions
      </Link>
    </article>
  );
}
