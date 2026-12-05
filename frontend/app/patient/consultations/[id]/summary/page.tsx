import { notFound } from "next/navigation";

import { ConsultationSummary } from "@/components/consultation/ConsultationSummary";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function PatientConsultationSummaryPage({ params }: PageProps) {
  const { id } = await params;
  const consultationId = Number(id);
  if (!Number.isInteger(consultationId) || consultationId <= 0) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-2xl px-4 py-6 sm:px-6 print:max-w-none print:p-0">
      <ConsultationSummary consultationId={consultationId} />
    </main>
  );
}
