"use client";

import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { TooltipProvider } from "@/components/ui/tooltip";
import { ReactQueryDevtools } from "@tanstack/react-query-devtools";
import posthog from "posthog-js";
import { useEffect, useState } from "react";
import { Toaster } from "@/components/ui/sonner";
import { AuthSync } from "@/features/auth/components/auth-sync";
import { ApiClientError } from "@/lib/api-client";
import { env } from "@/lib/env";

export function Providers({ children }: { children: React.ReactNode }) {
  const [queryClient] = useState(
    () =>
      new QueryClient({
        defaultOptions: {
          queries: {
            staleTime: 30_000,
            retry: (count, err) => !(err instanceof ApiClientError && err.status < 500) && count < 2,
          },
        },
      }),
  );

  useEffect(() => {
    // __loaded: StrictMode runs effects twice in dev.
    if (!env.posthogKey || posthog.__loaded) return;
    posthog.init(env.posthogKey, {
      api_host: "/ingest", // rewrite to the EU cloud (next.config.ts)
      ui_host: "https://eu.posthog.com",
      // Pinned defaults: pageviews on every App Router navigation (history change) + pageleave.
      defaults: "2026-08-30",
      person_profiles: "identified_only",
      // Product events are sent from the server (src/server/analytics.ts); no click autocapture.
      autocapture: false,
      capture_exceptions: true,
      // Replays: every input is masked; contact details carry `ph-no-capture` and are not recorded.
      session_recording: { maskAllInputs: true },
      // Only production sessions are recorded.
      disable_session_recording: process.env.NODE_ENV !== "production",
    });
  }, []);

  return (
    <QueryClientProvider client={queryClient}>
      <AuthSync />
      <TooltipProvider>{children}</TooltipProvider>
      <Toaster position="top-center" />
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}
