import { PatientProfilePage } from "@/components/member3/patient";
import { loadMember3Data } from "@/lib/member3-server";
import type { PatientProfile } from "@/lib/types/appointment";

export const dynamic = "force-dynamic";

export default async function PatientProfileRoute() {
  const result = await loadMember3Data<PatientProfile>("/patient/profile");
  return <PatientProfilePage {...result} />;
}
