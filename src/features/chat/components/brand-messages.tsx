"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { useT } from "@/components/dashboard/i18n";
import { StatusPill } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { ApplicantSheet } from "@/features/applications/components/dashboard/applicant-sheet";
import { ResultDialog } from "@/features/applications/components/dashboard/result-dialog";
import {
  useBrandApplications,
  useCanDecide,
  useUpdateApplicationReview,
} from "@/features/applications/hooks";
import { ApiClientError } from "@/lib/api-client";
import { useSheetHistory } from "@/lib/use-sheet-history";
import type { ChatSummary } from "../types";
import { useMessagesUrl } from "../use-messages-url";
import { AskVideoButton, LiveThread } from "./live-thread";
import { MessagesPage, THREAD_PAGE } from "./messages-page";

/**
 * /brand/messages: the team's chats with creators. `?chat=` is the open one, and also works for an
 * application nobody has written to yet: the first message opens it. The name on top opens the applicant's
 * sheet over the page (`?person=`); the card of the creator's post opens it on the posts (`&tab=videos`).
 */
export function BrandMessages() {
  const { inbox, openId, onOpen, person, set } = useMessagesUrl("brand");
  const applications = useBrandApplications(!inbox.off);
  const sheet = useSheetHistory();
  // The last person shown: the sheet keeps its content while it closes.
  const [shown, setShown] = useState(person);
  if (person && person !== shown) setShown(person);
  if (inbox.off) return null;
  return (
    <>
      <MessagesPage
        side="brand"
        chats={inbox.data?.chats ?? []}
        state={inbox.data ? undefined : inbox.isError ? "error" : "loading"}
        openId={openId}
        onOpen={onOpen}
        thread={
          openId && (
            <LiveThread
              key={openId}
              id={openId}
              side="brand"
              onBack={() => onOpen(null)}
              onPerson={() => {
                sheet.opened();
                set({ person: openId }, { history: sheet.history });
              }}
              onOpenVideo={() => {
                sheet.opened();
                set({ person: openId, tab: "videos" }, { history: sheet.history });
              }}
              action={(chat) => <Decision chat={chat} />}
              className={THREAD_PAGE}
            />
          )
        }
      />
      <ApplicantSheet
        id={person}
        application={applications.data?.find((a) => a.id === (person ?? shown) && !a.hidden)}
        loading={applications.isPending}
        onStep={() => {}}
        onClose={() => sheet.close(() => set({ person: undefined, tab: undefined }))}
      />
    </>
  );
}

/** Still undecided: accept, with the same dialog as the inbox. Then the result, and asking for the video. */
function Decision({ chat }: { chat: ChatSummary }) {
  const { t } = useT();
  const te = useTranslations();
  const [asking, setAsking] = useState(false);
  const review = useUpdateApplicationReview();
  // Not approved: no button, the thread says why nothing can be sent.
  const canDecide = useCanDecide();
  const { listing } = chat;
  const accept = () =>
    review.mutateAsync({ id: chat.id, brand_status: "accepted" }).then(
      () => toast.success(t("applications.result.sent")),
      (e: unknown) => {
        const key = e instanceof ApiClientError ? e.message : "errors.unknown";
        toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
        throw e;
      },
    );
  return (
    <>
      {listing.result ? (
        <>
          {/* Next to the button there is only room for it on wide screens; the list and the chat say it too. */}
          <StatusPill
            tone={listing.result === "accepted" ? "mint" : "secondary"}
            className={chat.can_ask_video ? "max-[1100px]:hidden" : undefined}
          >
            {t(`applications.status.${listing.result}`)}
          </StatusPill>
          {chat.can_ask_video && <AskVideoButton id={chat.id} />}
        </>
      ) : (
        canDecide &&
        !chat.closed && (
          <Button
            variant="outline"
            size="dash"
            className="border-transparent bg-mint-ink text-white hover:bg-mint-ink/90 hover:text-white"
            onClick={() => setAsking(true)}
          >
            {t("applications.action.accept")}
          </Button>
        )
      )}
      <ResultDialog
        mode={asking ? "accepted" : null}
        listing={listing.title}
        onClose={() => setAsking(false)}
        onConfirm={accept}
      />
    </>
  );
}
