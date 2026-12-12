import { ManagerFeedback } from "@/components/member3/manager";
import { loadManagerFeedback } from "@/lib/member3-server";

export const dynamic = "force-dynamic";

export default async function ManagerFeedbackRoute() {
  const result = await loadManagerFeedback();
  return <ManagerFeedback {...result} />;
}
