"use client";

import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { RoleGate } from "@/components/shared/role-gate";
import { BrandChatProvider, ChatRuntime } from "@/features/chat/chat-provider";
import { usePathname } from "@/i18n/navigation";

export default function Layout({ children }: { children: React.ReactNode }) {
  // RoleGate brings the <Suspense> for what reads the URL below it.
  return (
    <RoleGate role="brand" fallback={<DashboardShell>{null}</DashboardShell>}>
      <BrandChatProvider>
        <ChatRuntime side="brand">
          <Frame>{children}</Frame>
        </ChatRuntime>
      </BrandChatProvider>
    </RoleGate>
  );
}

/** Mesajlar fills the main column edge to edge. */
function Frame({ children }: { children: React.ReactNode }) {
  return <DashboardShell bleed={usePathname() === "/brand/messages"}>{children}</DashboardShell>;
}
