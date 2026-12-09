import { notFound } from "next/navigation";

import { ConsultationRoom } from "@/components/consultation/ConsultationRoom";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function PatientConsultationPage({ params }: PageProps) {
  const { id } = await params;
  const consultationId = Number(id);
  if (!Number.isInteger(consultationId) || consultationId <= 0) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-6 sm:px-6">
      <ConsultationRoom consultationId={consultationId} viewerRole="CUSTOMER" />
    </main>
  );
}
