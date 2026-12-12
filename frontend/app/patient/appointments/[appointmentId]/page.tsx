import { AppointmentDetail } from "@/components/member3/patient";
import { loadMember3Appointment } from "@/lib/member3-server";

export const dynamic = "force-dynamic";

export default async function PatientAppointmentDetailRoute({
  params,
}: {
  params: Promise<{ appointmentId: string }>;
}) {
  const { appointmentId } = await params;
  const result = await loadMember3Appointment(appointmentId);
  return <AppointmentDetail appointmentId={appointmentId} {...result} />;
}
