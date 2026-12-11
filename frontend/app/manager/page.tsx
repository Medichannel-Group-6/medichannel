import { ManagerDashboard } from "@/components/member3/manager";
import { loadMember3Data } from "@/lib/member3-server";

export const dynamic = "force-dynamic";

type DashboardData = {
  sessions: {
    sessionId: number;
    doctorName: string;
    startTime: string;
    sessionType: string;
    status: string;
    nowServing: number;
    booked: number;
    arrived: number;
    completed: number;
  }[];
  totalAppointmentsToday: number;
  paidToday: number;
  revenueToday: number;
};

export default async function ManagerDashboardRoute() {
  const result = await loadMember3Data<DashboardData>("/manager/dashboard/today");
  return <ManagerDashboard {...result} />;
}
