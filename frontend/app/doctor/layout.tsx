import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";

export default function DoctorLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardShell role="DOCTOR" title="Doctor dashboard">
      {children}
    </DashboardShell>
  );
}
