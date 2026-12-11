import { ManagerReports } from "@/components/member3/manager";
import { loadMember3Data } from "@/lib/member3-server";

export const dynamic = "force-dynamic";

type ReportData = {
  summary: {
    from: string;
    to: string;
    physicalCount: number;
    onlineCount: number;
    noShowRate: number;
    revenue: number;
    topDoctors: { doctorId: number; name: string; appointments: number }[];
  };
  perDay: { date: string; total: number; physical: number; online: number }[];
};

export default async function ManagerReportsRoute() {
  const [summary, perDay] = await Promise.all([
    loadMember3Data<ReportData["summary"]>("/manager/reports/summary"),
    loadMember3Data<ReportData["perDay"]>("/manager/reports/appointments-per-day"),
  ]);
  const result = summary.initialError || perDay.initialError
    ? { initialError: summary.initialError ?? perDay.initialError }
    : { initialData: { summary: summary.initialData!, perDay: perDay.initialData! } };
  return <ManagerReports {...result} />;
}
