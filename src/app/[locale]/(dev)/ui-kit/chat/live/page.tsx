"use client";

import { notFound, useSearchParams } from "next/navigation";
import { Suspense } from "react";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { AppShell } from "@/components/shared/app-shell";
import { ApplicationsPage } from "@/features/applications/components/dashboard/applications-page";
import { MyApplications } from "@/features/applications/components/my-applications";
import { BrandChatProvider, ChatRuntime } from "@/features/chat/chat-provider";
import { BrandMessages } from "@/features/chat/components/brand-messages";
import { CreatorMessages } from "@/features/chat/components/creator-messages";
import { CreatorChatProvider } from "@/features/chat/creator-chat-provider";

/**
 * The real chat screens with their real providers, on an address that needs no session, for browser tests
 * that answer `/api` themselves: `/ui-kit/chat/live?side=brand|creator&screen=messages|applications`. Without
 * such a test there is nothing to see here: the walkthrough on sample data is `/ui-kit/chat`. Dev only.
 */
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SHOW_UI_KIT !== "1") notFound();
  return (
    <Suspense>
      <Live />
    </Suspense>
  );
}

function Live() {
  const params = useSearchParams();
  const messages = params.get("screen") !== "applications";
  if (params.get("side") === "creator")
    return (
      <CreatorChatProvider>
        <ChatRuntime side="creator">
          <AppShell bleed={messages}>{messages ? <CreatorMessages /> : <MyApplications />}</AppShell>
        </ChatRuntime>
      </CreatorChatProvider>
    );
  return (
    <BrandChatProvider>
      <ChatRuntime side="brand">
        <DashboardShell bleed={messages}>
          {messages ? <BrandMessages /> : <ApplicationsPage />}
        </DashboardShell>
      </ChatRuntime>
    </BrandChatProvider>
  );
}
