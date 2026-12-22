"use client";

import { AppShell } from "@/components/shared/app-shell";
import { RoleGate } from "@/components/shared/role-gate";
import { ChatRuntime } from "@/features/chat/chat-provider";
import { CreatorChatProvider } from "@/features/chat/creator-chat-provider";
import { usePathname } from "@/i18n/navigation";

export default function Layout({ children }: { children: React.ReactNode }) {
  // RoleGate brings the <Suspense> for what reads the URL below it.
  return (
    <RoleGate role="creator" fallback={<AppShell>{null}</AppShell>}>
      <CreatorChatProvider>
        <ChatRuntime side="creator">
          <Frame>{children}</Frame>
        </ChatRuntime>
      </CreatorChatProvider>
    </RoleGate>
  );
}

/** Mesajlar fills the page under the header, edge to edge. */
function Frame({ children }: { children: React.ReactNode }) {
  return <AppShell bleed={usePathname() === "/me/messages"}>{children}</AppShell>;
}
