"use client";

import { QueryClient } from "@tanstack/react-query";
import { useTranslations } from "next-intl";
import { notFound } from "next/navigation";
import { Suspense, useLayoutEffect, useState } from "react";
import { toast } from "sonner";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { StatusPill } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { ApplicantSheet } from "@/features/applications/components/dashboard/applicant-sheet";
import { ApplicationsPage } from "@/features/applications/components/dashboard/applications-page";
import { ResultDialog } from "@/features/applications/components/dashboard/result-dialog";
import { brandKeys } from "@/features/brands/hooks";
import { ChatThread } from "@/features/chat/components/chat-thread";
import { MessagesPage, THREAD_PAGE } from "@/features/chat/components/messages-page";
import type { ChatListing } from "@/features/chat/types";
import { creatorKeys } from "@/features/creators/hooks";
import { meKeys } from "@/features/me/keys";
import { usePathname, useRouter } from "@/i18n/navigation";
import { MailMoment } from "../moments";
import { PreviewFrame } from "../preview-frame";
import { BRAND_NAME, brandApplications, brandChat, brandChats, chatExists, CREATOR_NAME } from "../sample";
import {
  APPLICATION_ID,
  askVideo,
  type BrandView,
  chatOpened,
  decide,
  type Scenario,
  send,
  update,
  useScenario,
} from "../scenario";

/** The brand's side of the chat walkthrough, in the real dashboard. Framed by /ui-kit/chat, or on its own. */
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SHOW_UI_KIT !== "1") notFound();
  return (
    <Suspense>
      <Brand />
    </Suspense>
  );
}

function Brand() {
  const s = useScenario();
  // Keyed by the jump: a new step starts with every dialog closed.
  return s && <BrandPreview key={s.run} scenario={s} />;
}

const PATHS: Partial<Record<string, BrandView>> = {
  "/brand/applications": "applications",
  "/brand/messages": "messages",
};

function BrandPreview({ scenario: s }: { scenario: Scenario }) {
  const [client] = useState(() => seeded(s));
  const router = useRouter();
  const pathname = usePathname();
  const view = s.brand;
  // The applicant sheet over Mesajlar. The id stays while it closes, so its content does not vanish first.
  const [person, setPerson] = useState<{ id: string; open: boolean } | null>(null);
  /** Whose posts tab is open in the sheet. The chat's tab is `sheetChat`: it also marks messages as seen. */
  const [postsOf, setPostsOf] = useState<string | null>(null);

  // The applicant's sheet is open by the URL, as on the real page.
  const run = s.run;
  useLayoutEffect(() => {
    router.replace(view === "applicant" ? `${pathname}?open=${APPLICATION_ID}` : pathname, { scroll: false });
  }, [router, pathname, view, run]);

  const openChat = (id: string | null) =>
    update((now) => ({
      brand: "messages",
      brandChat: id,
      sheetChat: null,
      ...chatOpened(now, "brand", id),
    }));

  if (view === "mail")
    return (
      <MailMoment
        to="Nigar"
        from={CREATOR_NAME}
        time="09:00"
        message={
          s.messages.findLast((m) => m.kind === "text" && m.application_id === APPLICATION_ID)?.text ?? ""
        }
        onOpen={() => openChat(APPLICATION_ID)}
      />
    );
  const open = brandChats(s).find((c) => c.id === s.brandChat);
  return (
    <PreviewFrame
      scenario={s}
      client={client}
      chat={{
        path: view === "messages" ? "/brand/messages" : "/brand/applications",
        unread: brandChats(s).filter((c) => c.unread > 0).length,
        has: (id) => chatExists(s, id),
        open: openChat,
        sheet: {
          openId: postsOf ?? s.sheetChat,
          tab: postsOf ? "videos" : "chat",
          show: (id, tab = "chat") => {
            setPostsOf(tab === "videos" ? id : null);
            const chatId = tab === "chat" ? id : null;
            update((now) => ({ sheetChat: chatId, ...chatOpened(now, "brand", chatId) }));
          },
          leave: () => {
            setPostsOf(null);
            update({ sheetChat: null });
          },
          unread: (id) => brandChat(s, id).unread,
          thread: (id, action) => (
            <ChatThread
              embedded
              chat={brandChat(s, id)}
              side="brand"
              onSend={(text) => onSend(id, text)}
              onReport={(input) => reported(id, input.block)}
              onOpenVideo={() => {
                setPostsOf(id);
                update({ sheetChat: null });
              }}
              action={action || (brandChat(s, id).can_ask_video && <AskVideo id={id} />)}
              className="flex-1"
            />
          ),
        },
      }}
      onLink={(path) => {
        const to = PATHS[path];
        if (to === "messages") openChat(null);
        else if (to) update({ brand: to, sheetChat: null });
        return !!to;
      }}
    >
      <DashboardShell bleed={view === "messages"}>
        {view === "messages" ? (
          <MessagesPage
            side="brand"
            chats={brandChats(s)}
            openId={s.brandChat}
            onOpen={(id) => openChat(id)}
            thread={
              open && (
                <ChatThread
                  chat={open}
                  side="brand"
                  onBack={() => openChat(null)}
                  onSend={(text) => onSend(open.id, text)}
                  onPerson={() => setPerson({ id: open.id, open: true })}
                  onOpenVideo={() => {
                    setPostsOf(open.id);
                    setPerson({ id: open.id, open: true });
                  }}
                  onReport={(input) => reported(open.id, input.block)}
                  action={<Decision key={open.id} listing={open.listing} canAskVideo={open.can_ask_video} />}
                  className={THREAD_PAGE}
                />
              )
            }
          />
        ) : (
          <ApplicationsPage key={run} />
        )}
        {view === "messages" && (
          <ApplicantSheet
            id={person?.open ? person.id : undefined}
            application={brandApplications(s).find((a) => a.id === person?.id)}
            loading={false}
            onStep={() => {}}
            onClose={() => setPerson((p) => p && { ...p, open: false })}
          />
        )}
      </DashboardShell>
      <ReportedToast />
    </PreviewFrame>
  );
}

const onSend = (id: string, text: string) => send("brand", text, id);

const reported = (id: string, block: boolean) => {
  if (block) update((s) => ({ blocked: [...s.blocked, id] }));
  window.dispatchEvent(new Event("chat-reported"));
};

/** The toast the real mutation would show. */
function ReportedToast() {
  const t = useTranslations("chat.report");
  useLayoutEffect(() => {
    const show = () => void toast.success(t("sent"));
    window.addEventListener("chat-reported", show);
    return () => window.removeEventListener("chat-reported", show);
  }, [t]);
  return null;
}

/** Accepted, but no link yet: the request goes to the creator as a note in the chat (founders, 2026-12-22). */
function AskVideo({ id }: { id: string }) {
  const t = useTranslations("chat");
  return (
    <Button size="dash" onClick={() => askVideo(id)}>
      {t("askVideo")}
    </Button>
  );
}

/** Still undecided → accept, with the same dialog as the inbox; then the result. */
function Decision({ listing, canAskVideo }: { listing: ChatListing; canAskVideo?: boolean }) {
  const t = useTranslations("dashboard.applications");
  const [asking, setAsking] = useState(false);
  return (
    <>
      {listing.result ? (
        <>
          {/* Next to the button there is only room for it on wide screens; the list and the chat say it too. */}
          <StatusPill
            tone={listing.result === "accepted" ? "mint" : "secondary"}
            className={canAskVideo ? "max-[1100px]:hidden" : undefined}
          >
            {t(`status.${listing.result}`)}
          </StatusPill>
          {canAskVideo && <AskVideo id={listing.application_id} />}
        </>
      ) : (
        <Button
          variant="outline"
          size="dash"
          className="border-transparent bg-mint-ink text-white hover:bg-mint-ink/90 hover:text-white"
          onClick={() => setAsking(true)}
        >
          {t("action.accept")}
        </Button>
      )}
      <ResultDialog
        mode={asking ? "accepted" : null}
        listing={listing.title}
        onClose={() => setAsking(false)}
        onConfirm={async () => decide(listing.application_id, "accepted")}
      />
    </>
  );
}

function seeded(s: Scenario) {
  const qc = new QueryClient({ defaultOptions: { queries: { staleTime: Infinity, retry: false } } });
  const brand = { id: "b1", slug: "nur-kafe", name: BRAND_NAME, review_status: "approved", role: "owner" };
  qc.setQueryData(meKeys.all, {
    id: "u1",
    email: "info@nurkafe.az",
    role: "brand",
    status: "active",
    full_name: "Nigar Əliyeva",
    creator: null,
    brand,
  });
  qc.setQueryData(brandKeys.mine, {
    ...brand,
    logo_url: null,
    category: "food",
    website: null,
    about: null,
    review_reason: null,
    created_at: new Date().toISOString(),
    brand_contacts: null,
  });
  for (const { creator: c } of brandApplications(s)) {
    if (!c) continue;
    // The window already shows their account; the endpoint has nothing to add.
    qc.setQueryData(creatorKeys.contacts(c.handle, "u1"), { instagram: null, phone: "+994 50 123 45 67" });
    qc.setQueryData(creatorKeys.public(c.handle, "u1"), {
      ...c,
      bio: "Bakıda yemək və kafe məkanları haqqında Reels çəkirəm. Montajı özüm edirəm",
      paid_open: true,
      barter_open: false,
      repost_open: false,
      portfolio_items: [],
    });
  }
  return qc;
}
