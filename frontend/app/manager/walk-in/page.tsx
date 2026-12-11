import { ManagerWalkIn } from "@/components/member3/manager";
import { loadMember3Data } from "@/lib/member3-server";
import type { SessionSummary } from "@/lib/types/appointment";

export const dynamic = "force-dynamic";

export default async function ManagerWalkInRoute() {
  const result = await loadMember3Data<SessionSummary[]>("/sessions?status=OPEN");
  return <ManagerWalkIn {...result} />;
}
