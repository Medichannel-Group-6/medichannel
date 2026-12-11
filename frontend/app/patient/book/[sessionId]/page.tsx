import { BookingPage } from "@/components/member3/patient";
import { loadMember3Data } from "@/lib/member3-server";
import type { SessionSummary } from "@/lib/types/appointment";

export const dynamic = "force-dynamic";

export default async function BookingForSessionRoute({
  params,
}: {
  params: Promise<{ sessionId: string }>;
}) {
  const { sessionId } = await params;
  const result = await loadMember3Data<SessionSummary[]>("/sessions?status=OPEN");
  return <BookingPage selectedSessionId={sessionId} {...result} />;
}
