"use client";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RoleGate } from "@/components/shared/role-gate";

export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <RoleGate role="brand" fallback={<DashboardShell>{null}</DashboardShell>}>
      <DashboardShell>{children}</DashboardShell>
    </RoleGate>
  );
}
