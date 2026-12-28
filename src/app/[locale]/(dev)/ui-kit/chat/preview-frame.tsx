"use client";

import { type QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { type MouseEvent, type ReactNode, useLayoutEffect } from "react";
import { toast } from "sonner";
import { applicationKeys } from "@/features/applications/hooks";
import { ChatContext, type ChatEntry } from "@/features/chat/chat-context";
import { brandApplications, myApplications, post } from "./sample";
import { addVideo, decide, openApplications, type Scenario } from "./scenario";

/**
 * What both frames need around the real screens: their data on the walkthrough's state, answers for the
 * few requests they send, and links that stay inside the preview.
 */
export function PreviewFrame({
  scenario: s,
  client,
  chat,
  onLink,
  children,
}: {
  scenario: Scenario;
  client: QueryClient;
  chat: ChatEntry;
  /** A link to one of the preview's own pages. False: it leads out of the preview. */
  onLink: (path: string) => boolean;
  children: ReactNode;
}) {
  useLayoutEffect(() => {
    client.setQueryData(applicationKeys.brand, brandApplications(s));
    client.setQueryData(applicationKeys.mine, myApplications(s));
  }, [client, s]);
  useLayoutEffect(answerRequests, []);

  const keepInside = (e: MouseEvent) => {
    const link = (e.target as Element).closest("a");
    if (!link) return;
    // Next's Link leaves a prevented click alone, so nothing navigates.
    e.preventDefault();
    const path = new URL(link.href, window.location.href).pathname.replace(/^\/(az|ru|en)(?=\/|$)/, "");
    if (!onLink(path)) toast("Prototipdə bu səhifə yoxdur");
  };

  return (
    <QueryClientProvider client={client}>
      <ChatContext value={chat}>
        <div className="contents" onClickCapture={keepInside}>
          {children}
        </div>
      </ChatContext>
    </QueryClientProvider>
  );
}

/** Answers the screens' own /api writes from the walkthrough, so accepting and adding the video work. */
function answerRequests() {
  const real = window.fetch;
  const json = (data: unknown) => Response.json({ data });
  window.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.pathname : input.url;
    if (!url.startsWith("/api/")) return real(input, init);
    const body = typeof init?.body === "string" ? JSON.parse(init.body) : {};
    const seen_at = new Date().toISOString();
    if (url === "/api/brand/applications/seen") {
      openApplications(body.ids);
      return json({ ids: body.ids, seen_at });
    }
    if (url.startsWith("/api/applications/") && init?.method === "PATCH") {
      const id = url.split("/").at(-1);
      const status = body.brand_status ?? "new";
      if (id && body.brand_status) {
        decide(id, status === "accepted" || status === "declined" ? status : null, body.decline_note ?? "");
      }
      return json({ id, brand_status: status, brand_note: body.brand_note ?? null, brand_seen_at: seen_at });
    }
    if (url === "/api/posts") {
      addVideo(body.application_id, body.url);
      return json(post(body.url, body.application_id));
    }
    if (url.startsWith("/api/posts/")) return json({ id: url.split("/")[3], seen_by_brand_at: seen_at });
    return Response.json({ error: { code: "not_found", message: "errors.notFound" } }, { status: 404 });
  };
  return () => {
    window.fetch = real;
  };
}
