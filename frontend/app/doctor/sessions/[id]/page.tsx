import { notFound } from "next/navigation";

import { DoctorSessionPatientsView } from "@/components/doctor/PatientQueueTable";

export const dynamic = "force-dynamic";

type PageProps = {
  params: Promise<{ id: string }>;
};

export default async function DoctorSessionDetailPage({ params }: PageProps) {
  const { id } = await params;
  const sessionId = Number(id);
  if (!Number.isInteger(sessionId) || sessionId <= 0) {
    notFound();
  }

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6">
      <DoctorSessionPatientsView sessionId={sessionId} />
    </main>
  );
}
