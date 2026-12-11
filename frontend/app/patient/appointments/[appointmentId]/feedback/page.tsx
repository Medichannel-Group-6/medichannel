import { PatientFeedbackPage } from "@/components/member3/patient";
import { loadMember3Appointment } from "@/lib/member3-server";

export const dynamic = "force-dynamic";

export default async function AppointmentFeedbackRoute({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  const { appointmentId } = await params;
  const result = await loadMember3Appointment(appointmentId);
  return (
    <PatientFeedbackPage
      selectedAppointmentId={appointmentId}
      initialData={result.initialData ? { appointments: [result.initialData] } : undefined}
      initialError={result.initialError}
    />
  );
}
