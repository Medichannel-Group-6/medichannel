import type { ReactNode } from "react";
import { DashboardShell } from "@/components/layout/DashboardShell";

export default function ManagerLayout({ children }: { children: ReactNode }) {
  return (
    <DashboardShell role="MANAGER" title="Manager dashboard">
      {children}
    </DashboardShell>
  );
}
