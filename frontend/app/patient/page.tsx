import { PatientHome } from "@/components/member3/patient";
import { loadMember3Appointments } from "@/lib/member3-server";

export const dynamic = "force-dynamic";

export default async function PatientPage() {
  const result = await loadMember3Appointments("upcoming");
  return <PatientHome {...result} />;
}
