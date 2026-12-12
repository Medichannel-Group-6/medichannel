import { PatientFeedbackPage } from "@/components/member3/patient";
import { loadMember3FeedbackCandidates } from "@/lib/member3-server";

export const dynamic = "force-dynamic";

export default async function PatientFeedbackRoute() {
  const result = await loadMember3FeedbackCandidates();
  return <PatientFeedbackPage {...result} />;
}
