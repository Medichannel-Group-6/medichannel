import { ManagerReception } from "@/components/member3/manager";
import { loadManagerReception } from "@/lib/member3-server";

export const dynamic = "force-dynamic";

export default async function ManagerReceptionRoute() {
  const result = await loadManagerReception();
  return <ManagerReception {...result} />;
}
