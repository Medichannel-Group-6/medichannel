import { notFound } from "next/navigation";

import { DoctorConsultationWorkspace } from "@/components/consultation/ConsultationNotesForm";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function DoctorConsultationPage({ params }: PageProps) {
  const { id } = await params;
  const consultationId = Number(id);
  if (!Number.isInteger(consultationId) || consultationId <= 0) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <DoctorConsultationWorkspace consultationId={consultationId} />
    </main>
  );
}
