import { AppointmentList } from "@/components/member3/patient";
import { loadMember3AllAppointments } from "@/lib/member3-server";

export const dynamic = "force-dynamic";

export default async function PatientAppointmentsRoute() {
  const result = await loadMember3AllAppointments();
  return <AppointmentList {...result} />;
}
