"use client";

import { Dialog } from "@base-ui/react/dialog";
import { AltArrowLeftIcon } from "@solar-icons/react/linear/alt-arrow-left";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { AltArrowDownIcon } from "@solar-icons/react/linear/alt-arrow-down";
import { ChatRoundLineIcon } from "@solar-icons/react/linear/chat-round-line";
import { CheckCircleIcon } from "@solar-icons/react/linear/check-circle";
import { CloseIcon } from "@solar-icons/react/linear/close";
import { CloseCircleIcon } from "@solar-icons/react/linear/close-circle";
import { LinkIcon } from "@solar-icons/react/linear/link";
import { MapPointIcon } from "@solar-icons/react/linear/map-point";
import { SquareArrowRightUpIcon } from "@solar-icons/react/linear/square-arrow-right-up";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/dashboard/avatar";
import { DetailSheet, type SheetMenuAction, SheetSection } from "@/components/dashboard/detail-sheet";
import { formatDate, formatMoney, formatNumber, formatPercent } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { SheetBody } from "@/components/dashboard/sheet-parts";
import { StatusPill, type StatusTone } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useChat } from "@/features/chat/chat-context";
import { type SheetTab, SheetTabs } from "@/features/chat/components/sheet-tabs";
import { dealOpen } from "@/features/creators/form";
import { usePublicCreator } from "@/features/creators/hooks";
import { useCreatorWho } from "@/features/creators/who";
import { useMe } from "@/features/me/hooks";
import { useSeePosts } from "@/features/posts/hooks";
import { Link } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { portfolioPath } from "@/lib/portfolio";
import { cn } from "@/lib/utils";
import { useIsPhone } from "@/lib/use-is-phone";
import { type ApplicationResult, type BrandApplicationStatus, DEAL_FORMATS } from "@/schemas";
import { type BrandApplication, useCanDecide, useUpdateApplicationReview } from "../../hooks";
import { ApplicantContacts } from "./applicant-contacts";
import { NoteField } from "./applicant-note";
import { ApplicantPortfolio } from "./applicant-portfolio";
import { ApplicantVideo, VideoStatsNote } from "./applicant-video";
import { applicantNumbers, BRAND_STATUS_TONE, canShortlist, isDecided } from "./application-lib";
import { ResultDialog, type ResultChoice } from "./result-dialog";
import { ShortlistButton } from "./shortlist-button";

/**
 * One application in the inbox, with everything a brand needs to decide without leaving the list
 * (founders, 2026-12-18): who applied and their numbers, the listing and what they wrote, then the whole
 * public profile (portfolio, bio, terms, directions) and how to reach them, and the team's own status
 * and note. Desktop: a wide sheet in two columns, the person and the decisions fixed on the left, the
 * sections scrolling on the right. Phones: the full-screen page, one column.
 *
 * The profile is read from the public profile endpoint with `from=sheet`, so opening the sheet is a
 * "profile viewed" signal for the creator, like opening their page. The note and the private statuses
 * stay with the team; accepting or declining e-mails the creator (spec "Application results for creators").
 */
export function ApplicantSheet({
  id,
  application: a,
  loading,
  position,
  onStep: step,
  onClose: close,
}: {
  id: string | undefined;
  /** The row from the inbox list; undefined while it loads or when the id is not the brand's. */
  application: BrandApplication | undefined;
  loading: boolean;
  /** Where the open row stands in the filtered list (phones: previous / next). */
  position?: { index: number; total: number };
  onStep: (delta: 1 | -1) => void;
  onClose: () => void;
}) {
  const { t, lang } = useT();
  const locale = useLocale();
  const te = useTranslations();
  const tm = useTranslations("campaign.mine");
  const tt = useTranslations("taxonomy");
  const tp = useTranslations("creator.public");
  const tc = useTranslations("chat");
  const chat = useChat();
  // The chat's and the posts' tabs, only where the chat exists. Another applicant, or the sheet opened again,
  // starts on the application.
  const chatTab = chat?.sheet;
  const tab: SheetTab = a && chatTab?.openId === a.id ? chatTab.tab : "application";
  const chatOpen = tab === "chat";
  const setTab = (next: SheetTab) =>
    next === "application" || !a ? chatTab?.show(null) : chatTab?.show(a.id, next);
  const onStep = (delta: 1 | -1) => {
    chatTab?.leave?.();
    step(delta);
  };
  const onClose = () => {
    chatTab?.leave?.();
    close();
  };
  const who = useCreatorWho();
  const phone = useIsPhone();
  const review = useUpdateApplicationReview();
  const me = useMe();
  const c = a?.creator;
  const numbers = a ? applicantNumbers(a) : null;
  // The whole profile, as the creator's page shows it. Loading it is the "profile viewed" signal.
  const profile = usePublicCreator(
    c?.handle ?? "",
    me.data?.id ?? null,
    !!id && !!c?.handle && !!me.data,
    "sheet",
  );
  const p = profile.data;

  // A video nobody on the team has opened is marked seen once it is on screen: with the tabs, on its own.
  const post = a?.posts?.[0];
  useSeePosts(id && post && (!chatTab || tab === "videos") ? [post] : []);

  const onError = (e: unknown) => {
    const key = e instanceof ApiClientError ? e.message : "errors.unknown";
    toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
  };
  const setStatus = (brand_status: BrandApplicationStatus) =>
    a && review.mutate({ id: a.id, brand_status }, { onError });
  // Accepting and declining tell the creator: they go through the dialog first (D4).
  const [dialog, setDialog] = useState<ApplicationResult | null>(null);
  const confirmResult = (choice: ResultChoice) =>
    a
      ? review
          .mutateAsync({
            id: a.id,
            brand_status: choice.result,
            ...(choice.result === "declined" && {
              decline_reason: choice.reason,
              decline_note: choice.note || null,
            }),
          })
          .then(() => {
            toast.success(t("applications.result.sent"));
            // Accepted: the terms are agreed in the chat, so it opens by itself (founders, 2026-12-22).
            if (choice.result === "accepted") chatTab?.show(a.id);
          })
          .catch((e: unknown) => {
            onError(e);
            throw e;
          })
      : Promise.resolve();
  const label = (group: "categories" | "cities" | "shootOptions", v: string) =>
    tt.has(`${group}.${v}` as never) ? tt(`${group}.${v}` as never) : v;

  // Taking a decision back is the quiet action next to the two results. The shortlist has its own button.
  const moreActions: SheetMenuAction[] = [
    ...(a && ((a.brand_status !== "new" && a.brand_status !== "shortlisted") || a.result)
      ? [{ label: t("applications.action.backToNew"), onClick: () => setStatus("new") }]
      : []),
  ];
  // A brand that is not approved has no answers to give yet: a line says so where the buttons would be.
  const canDecide = useCanDecide();
  const open = !!a && !isDecided(a);
  const deciding = open && canDecide;
  const notApproved = open && !canDecide && (
    <p className="m-0 text-pretty text-muted-foreground">{t("applications.notApproved")}</p>
  );

  // ── The pieces both layouts share ─────────────────────────────────────────

  // The same two results as on the list's rows: not a fit in white, accept in filled green.
  const decline = deciding && (
    <Button
      variant="outline"
      size="dash"
      className={cn(
        "h-11 flex-1",
        chatTab && "border-destructive px-2 text-destructive hover:bg-destructive/5 hover:text-destructive",
      )}
      disabled={review.isPending}
      onClick={() => setDialog("declined")}
    >
      <CloseCircleIcon aria-hidden="true" className="size-[18px]" />
      {t("applications.action.decline")}
    </Button>
  );
  const accept = deciding && (
    <Button
      variant="outline"
      size="dash"
      className={cn(
        "h-11 flex-1 border-transparent bg-mint-ink text-white hover:bg-mint-ink/90 hover:text-white",
        chatTab && "px-2",
      )}
      disabled={review.isPending}
      onClick={() => setDialog("accepted")}
    >
      <CheckCircleIcon aria-hidden="true" className="size-[18px]" />
      {t("applications.action.accept")}
    </Button>
  );

  // Only where there is a chat (chat-context.tsx).
  const write = a && chat && !chatOpen && (
    <Button
      variant="outline"
      size="dash"
      className="h-11 w-full"
      onClick={() => (chatTab ? setTab("chat") : chat.open(a.id))}
    >
      <ChatRoundLineIcon aria-hidden="true" className="size-[18px]" />
      {tc(chat.has(a.id) ? "open" : "write")}
    </Button>
  );

  const statusPill = a && (
    <StatusPill tone={BRAND_STATUS_TONE[a.brand_status]} className="content-in">
      {t(`applications.status.${a.brand_status}`)}
    </StatusPill>
  );
  const city = c?.city && (
    <span className="inline-flex min-w-0 content-in items-center gap-1 text-muted-foreground">
      <MapPointIcon aria-hidden="true" className="size-4 shrink-0" />
      <span className="truncate">{label("cities", c.city)}</span>
    </span>
  );

  // Two columns 24px apart: name over publish date on the left, pay pill over the link on the right.
  const listing = a && (
    <section className="flex gap-6 rounded-[16px] bg-card px-4 py-3.5 shadow-control">
      <div className="flex min-w-0 flex-1 flex-col gap-3">
        <div className="flex flex-col gap-0.5">
          <span className="leading-snug font-semibold text-pretty [overflow-wrap:anywhere]">
            {a.campaign.title ?? tm("untitled")}
          </span>
          {a.bid_amount !== null && (
            <span className="text-[13px] text-muted-foreground tabular-nums">
              {t("applications.col.bid")}: {formatMoney(a.bid_amount)}
            </span>
          )}
        </div>
        <span className="text-muted-foreground">
          {t("listings.published")}:{" "}
          <span className="font-medium text-foreground tabular-nums">
            {formatDate(a.campaign.published_at, lang)}
          </span>
        </span>
      </div>
      <div className="flex shrink-0 flex-col items-end justify-between gap-3">
        <StatusPill tone={PAY_TONE[a.campaign.compensation_type] ?? "secondary"}>
          {tt.has(`compensation.${a.campaign.compensation_type}` as never)
            ? tt(`compensation.${a.campaign.compensation_type}` as never)
            : a.campaign.compensation_type}
        </StatusPill>
        <Link
          href={`/brand/campaigns?open=${a.campaign.id}`}
          className="-my-2 inline-flex min-h-9 items-center font-medium hover:underline max-md:min-h-11"
        >
          {t("applications.viewListing")}
        </Link>
      </div>
    </section>
  );

  const message = a?.message?.trim() ? (
    <Panel title={t("applications.message")}>
      <p className="m-0 leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">{a.message}</p>
    </Panel>
  ) : null;

  // Desktop: the listing and what the creator wrote for it are one panel, the application itself.
  const application = a && (
    <section className={PANEL}>
      <div className="flex items-start justify-between gap-4">
        <div className="flex min-w-0 flex-col gap-1.5">
          <h3 className="m-0 text-[15px] leading-snug font-semibold tracking-[-0.01em] text-pretty [overflow-wrap:anywhere]">
            {a.campaign.title ?? tm("untitled")}
          </h3>
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5 text-[13px] text-muted-foreground">
            <StatusPill tone={PAY_TONE[a.campaign.compensation_type] ?? "secondary"}>
              {tt.has(`compensation.${a.campaign.compensation_type}` as never)
                ? tt(`compensation.${a.campaign.compensation_type}` as never)
                : a.campaign.compensation_type}
            </StatusPill>
            {a.bid_amount !== null && (
              <span>
                {t("applications.col.bid")}:{" "}
                <span className="font-medium text-foreground tabular-nums">{formatMoney(a.bid_amount)}</span>
              </span>
            )}
            <span>
              {t("listings.published")}:{" "}
              <span className="font-medium text-foreground tabular-nums">
                {formatDate(a.campaign.published_at, lang)}
              </span>
            </span>
          </div>
        </div>
        <Link
          href={`/brand/campaigns?open=${a.campaign.id}`}
          className="-my-1.5 inline-flex min-h-9 shrink-0 items-center text-[13px] font-medium whitespace-nowrap hover:underline"
        >
          {t("applications.viewListing")}
        </Link>
      </div>
      {a.message?.trim() && (
        <div className="flex flex-col gap-1.5 border-t border-border pt-3.5">
          <h4 className="m-0 text-xs font-medium text-muted-foreground">{t("applications.message")}</h4>
          <p className="m-0 leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">{a.message}</p>
        </div>
      )}
    </section>
  );

  // From the profile once it is here; the application's own copy of the lists until then.
  const categories = (p?.categories ?? c?.categories ?? []).map((v) => label("categories", v));
  const shoot = (p?.shoot_options ?? c?.shoot_options ?? []).map((v) => label("shootOptions", v));
  const terms = p ? DEAL_FORMATS.filter((f) => dealOpen(p, f)).map((f) => tt(`dealFormats.${f}`)) : [];
  const about = (p?.bio?.trim() || terms.length > 0 || categories.length > 0 || shoot.length > 0) && (
    <Panel title={t("applications.about")}>
      {p?.bio?.trim() && (
        <p className="m-0 leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">{p.bio}</p>
      )}
      {terms.length > 0 && <Chips title={t("applications.terms")} items={terms} />}
      {categories.length > 0 && <Chips title={t("applications.categories")} items={categories} limit={8} />}
      {shoot.length > 0 && <Chips title={t("applications.shoot")} items={shoot} />}
    </Panel>
  );

  const portfolio =
    p && p.portfolio_items.length > 0 ? (
      <Panel title={tp("portfolio")} className="content-in">
        <ApplicantPortfolio creator={p} />
      </Panel>
    ) : profile.isPending && c?.handle ? (
      // Holds the section's place while the profile loads, so the ones below do not jump.
      <div aria-hidden="true" className={PANEL}>
        <Skeleton className="h-3.5 w-20 rounded-full" />
        <Skeleton className="h-10 w-full rounded-[10px]" />
        <Skeleton className="h-[150px] w-full rounded-[14px] max-md:h-32" />
      </div>
    ) : null;

  // The accepted creator's video: first in the sheet, it is what the brand comes back for.
  // With the tabs it has its own.
  const video = post && !chatTab && (
    <Panel title={t("applications.video.title")}>
      <ApplicantVideo post={post} />
      <VideoStatsNote />
    </Panel>
  );

  const videoTab = post ? (
    <div className={`${PANEL} content-in`}>
      <ApplicantVideo post={post} />
      <VideoStatsNote />
    </div>
  ) : (
    <p className="m-0 text-muted-foreground">{t("listings.noVideos")}</p>
  );

  const contact = a && c?.handle && (
    <Panel title={chat ? tc("otherContacts") : t("applications.contact")}>
      {/* Keyed by the application: another applicant starts with the contacts closed. */}
      <ApplicantContacts key={a.id} handle={c.handle} instagram={numbers?.handle ?? null} />
    </Panel>
  );

  // Keyed by the application: moving to another row starts the field afresh (its own key: the contacts next
  // to it are keyed by the id too).
  const note = a && <NoteField key={`note-${a.id}`} application={a} />;

  // Private to the team, so an unapproved brand can use it too. At once: the note is right below.
  const kept = a?.brand_status === "shortlisted";
  const shortlist = a && canShortlist(a) && (
    <ShortlistButton
      shortlisted={kept}
      disabled={review.isPending}
      className="h-11 w-full"
      onClick={() =>
        review.mutate(
          { id: a.id, brand_status: kept ? "new" : "shortlisted" },
          {
            onSuccess: () =>
              toast.success(t(kept ? "applications.shortlistRemoved" : "applications.shortlistAdded")),
            onError,
          },
        )
      }
    />
  );

  // For a colleague in WhatsApp: opens this applicant, for signed-in members of the team only.
  const copyLink = a && (
    <button
      type="button"
      onClick={async () => {
        try {
          await navigator.clipboard.writeText(
            `${window.location.origin}/${locale}/brand/applications?open=${a.id}`,
          );
          toast.success(t("listings.linkCopied"));
        } catch {
          toast.error(t("applications.copyFailed"));
        }
      }}
      className="inline-flex h-9 press items-center gap-1.5 rounded-full px-3 font-medium hover:bg-muted max-md:h-11"
    >
      <LinkIcon aria-hidden="true" className="size-4" />
      {t("listings.copyLink")}
    </button>
  );

  const openProfile = c?.handle && (
    <Link
      href={portfolioPath(c.handle)}
      target="_blank"
      className="inline-flex h-9 press items-center gap-1.5 rounded-full px-3 font-medium hover:bg-muted max-md:h-11"
    >
      {t("applications.openProfile")}
      <SquareArrowRightUpIcon aria-hidden="true" className="size-4" />
    </Link>
  );

  const result = (
    <ResultDialog
      mode={dialog}
      listing={a?.campaign.title}
      onClose={() => setDialog(null)}
      onConfirm={confirmResult}
    />
  );

  // Where the chat exists, the application, the chat and the video are tabs; otherwise the application alone.
  const withTabs = (body: ReactNode, chatAction?: ReactNode) =>
    chatTab && a ? (
      <SheetTabs
        tab={tab}
        onChange={setTab}
        unread={chatTab.unread(a.id)}
        thread={chatTab.thread(a.id, chatAction)}
        videos={<div className="md:px-6 md:pb-8">{videoTab}</div>}
        videoCount={post ? 1 : 0}
        className="md:min-h-0 md:flex-1"
      >
        {body}
      </SheetTabs>
    ) : (
      body
    );

  // ── Phones: the full-screen page, one column ──────────────────────────────

  if (phone) {
    const stepButton =
      "inline-flex size-11 touch-manipulation items-center justify-center rounded-full text-foreground select-none active:bg-muted disabled:opacity-40";
    return (
      <>
        <DetailSheet
          open={!!id}
          onClose={onClose}
          loading={loading}
          title={a ? <span className="content-in">{c?.display_name || "–"}</span> : loading ? null : "–"}
          avatar={
            a && <Avatar name={c?.display_name || "?"} src={c?.avatar_url} size={48} className="content-in" />
          }
          meta={
            a && (
              <>
                {city}
                {statusPill}
              </>
            )
          }
          headerEnd={
            position ? (
              <>
                <button
                  type="button"
                  aria-label={t("common.previous")}
                  disabled={position.index === 0}
                  onClick={() => onStep(-1)}
                  className={stepButton}
                >
                  <AltArrowLeftIcon className="size-5" />
                </button>
                <span className="text-[13px] text-muted-foreground tabular-nums">
                  {position.index + 1} / {position.total}
                </span>
                <button
                  type="button"
                  aria-label={t("common.next")}
                  disabled={position.index >= position.total - 1}
                  onClick={() => onStep(1)}
                  className={stepButton}
                >
                  <AltArrowRightIcon className="size-5" />
                </button>
              </>
            ) : undefined
          }
          moreActions={chatOpen ? undefined : moreActions}
          bodyClassName={chatOpen ? "overflow-hidden max-md:gap-3 max-md:pb-0" : undefined}
          actions={
            deciding && !chatOpen ? (
              <>
                {chatTab ? accept : decline}
                {chatTab ? decline : accept}
              </>
            ) : undefined
          }
        >
          {a &&
            numbers &&
            withTabs(
              // Keyed by the application: moving to another row starts the body afresh.
              <SheetBody key={a.id}>
                <div className="grid grid-cols-2 gap-2">
                  <Stat label={t("applications.col.followers")} value={formatNumber(numbers.followers)} />
                  <Stat
                    label={t("applications.engagement")}
                    value={numbers.engagement === null ? "–" : formatPercent(numbers.engagement, 1)}
                  />
                </div>
                {notApproved}
                {write}
                {shortlist}
                <div className="-my-2 flex justify-center">{copyLink}</div>
                {note}
                {video}
                {listing}
                {message}
                {portfolio}
                {about}
                {contact}
                {openProfile && <div className="flex justify-center">{openProfile}</div>}
              </SheetBody>,
              !deciding ? undefined : (
                <Button
                  variant="outline"
                  size="dash"
                  className="border-transparent bg-mint-ink text-white hover:bg-mint-ink/90 hover:text-white"
                  disabled={review.isPending}
                  onClick={() => setDialog("accepted")}
                >
                  {t("applications.action.accept")}
                </Button>
              ),
            )}
        </DetailSheet>
        {result}
      </>
    );
  }

  // ── Desktop: the wide sheet, the person on the left and the sections on the right ──

  const name = c?.display_name || "–";
  const line = [numbers?.handle ? `@${numbers.handle}` : null, c ? who(c) : null].filter(Boolean).join(" · ");
  return (
    <>
      <Dialog.Root open={!!id} onOpenChange={(next) => !next && onClose()}>
        <Dialog.Portal>
          <Dialog.Backdrop className="fixed inset-0 z-40 bg-[oklch(0.2_0.012_50/0.2)] transition-opacity duration-500 ease-(--ease-drawer) data-ending-style:opacity-0 data-ending-style:duration-300 data-starting-style:opacity-0" />
          {/* Same motion as DetailSheet: in from the right in 500ms, out along the same path in 300ms. */}
          <Dialog.Popup className="fixed inset-y-0 right-0 z-50 flex w-[1040px] max-w-[calc(100vw-56px)] flex-col overflow-hidden rounded-l-[22px] bg-card text-sm shadow-(--shadow-float) transition-[translate,opacity] duration-500 ease-(--ease-drawer) outline-none data-ending-style:translate-x-full data-ending-style:duration-300 data-starting-style:translate-x-full motion-reduce:data-ending-style:opacity-0 motion-reduce:data-starting-style:opacity-0">
            <div className="flex h-14 shrink-0 items-center justify-between gap-3 pr-3 pl-4 shadow-[inset_0_-1px_0_var(--border)]">
              <Dialog.Close
                aria-label={t("common.closeSheet")}
                title={t("common.close")}
                className="inline-flex size-9 shrink-0 press items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground"
              >
                <CloseIcon className="size-[18px]" />
              </Dialog.Close>
              <div className="flex items-center gap-1">
                {copyLink}
                {openProfile}
              </div>
            </div>
            <div className="flex min-h-0 flex-1">
              <aside className="flex w-[320px] shrink-0 flex-col gap-5 overflow-y-auto px-6 pt-7 pb-6 shadow-[inset_-1px_0_0_var(--border)] [&>*]:shrink-0">
                {a && numbers ? (
                  <>
                    <div className="flex flex-col items-center gap-3 text-center">
                      <Avatar
                        name={c?.display_name || "?"}
                        src={c?.avatar_url}
                        size={88}
                        className="content-in"
                      />
                      <div className="flex min-w-0 flex-col gap-1">
                        <Dialog.Title className="m-0 content-in text-[22px] leading-tight font-semibold tracking-[-0.025em] [overflow-wrap:anywhere]">
                          {name}
                        </Dialog.Title>
                        {line && <span className="content-in text-[13px] text-muted-foreground">{line}</span>}
                      </div>
                      <div className="flex flex-wrap items-center justify-center gap-x-2 gap-y-1">
                        {city}
                        {statusPill}
                      </div>
                    </div>
                    <div className="grid content-in grid-cols-2 gap-2">
                      <Tile label={t("applications.col.followers")} value={formatNumber(numbers.followers)} />
                      <Tile
                        label={t("applications.engagement")}
                        value={numbers.engagement === null ? "–" : formatPercent(numbers.engagement, 1)}
                      />
                    </div>
                    {!deciding && write}
                    {notApproved}
                    {(deciding || moreActions.length > 0) && (
                      <div className="flex flex-col gap-2">
                        {deciding &&
                          // With the chat: the two answers side by side. Without: full width each, the good one on top.
                          (chatTab ? (
                            <>
                              <div className="flex gap-2">
                                {accept}
                                {decline}
                              </div>
                              {write}
                            </>
                          ) : (
                            <>
                              <div className="flex">{accept}</div>
                              {write}
                              <div className="flex">{decline}</div>
                            </>
                          ))}
                        {moreActions.length > 0 && (
                          <div className="flex flex-wrap justify-center gap-x-4">
                            {moreActions.map((m) => (
                              <button
                                key={m.label}
                                type="button"
                                disabled={review.isPending}
                                onClick={m.onClick}
                                className="h-9 press px-1 text-[13px] font-medium text-muted-foreground hover:text-foreground disabled:opacity-50"
                              >
                                {m.label}
                              </button>
                            ))}
                          </div>
                        )}
                      </div>
                    )}
                    {shortlist}
                    {note}
                    {/* Reaching the creator sits with the decision, not at the end of the profile. */}
                    {c?.handle && (
                      <ContactAccordion key={a.id} handle={c.handle} instagram={numbers?.handle ?? null} />
                    )}
                  </>
                ) : loading ? (
                  <div aria-hidden="true" className="flex flex-col items-center gap-3">
                    <Skeleton className="size-22 rounded-full" />
                    <Skeleton className="h-6 w-40 rounded-full" />
                    <Skeleton className="h-4 w-28 rounded-full" />
                    <Skeleton className="mt-3 h-16 w-full rounded-[14px]" />
                  </div>
                ) : (
                  <Dialog.Title className="m-0 text-center text-xl font-semibold">–</Dialog.Title>
                )}
              </aside>
              <div
                className={cn(
                  "flex min-w-0 flex-1 flex-col bg-background",
                  !chatTab && "overflow-y-auto pt-6",
                )}
              >
                {withTabs(
                  <div className="flex flex-col gap-4 px-6 pb-8">
                    {a ? (
                      // Keyed by the application: another row starts at the top, and fades in once.
                      <div key={a.id} className="flex content-in flex-col gap-4">
                        {video}
                        {application}
                        {portfolio}
                        {about}
                      </div>
                    ) : loading ? (
                      <div aria-hidden="true" className="flex flex-col gap-4">
                        <Skeleton className="h-24 w-full rounded-[18px]" />
                        <Skeleton className="h-56 w-full rounded-[18px]" />
                      </div>
                    ) : null}
                  </div>,
                )}
              </div>
            </div>
          </Dialog.Popup>
        </Dialog.Portal>
      </Dialog.Root>
      {result}
    </>
  );
}

/** A section of the sheet: a white card with a hairline edge (a filled grey box would read as a field). */
const PANEL =
  "flex flex-col gap-3.5 rounded-[18px] bg-card px-5 py-4 shadow-control max-md:rounded-[16px] max-md:px-4 max-md:py-3.5";

function Panel({ title, className, children }: { title: string; className?: string; children: ReactNode }) {
  return (
    <section className={className ? `${PANEL} ${className}` : PANEL}>
      <h3 className="m-0 text-[15px] font-semibold tracking-[-0.01em]">{title}</h3>
      {children}
    </section>
  );
}

/**
 * Əlaqə in the left column, closed until asked for. Opening it is the ask for the contacts, so it
 * calls the endpoint at once (the "contacts opened" signal) with no second button inside.
 * Nothing animates: the dashboard opens and closes in place. Keyed by the application by the caller.
 */
function ContactAccordion({ handle, instagram }: { handle: string; instagram: string | null }) {
  const { t } = useT();
  const tc = useTranslations("chat");
  // The chat is the way to reach them; this is the rest.
  const chat = useChat();
  const [open, setOpen] = useState(false);
  return (
    <section className="flex flex-col rounded-[16px] bg-card shadow-control">
      <h3 className="m-0">
        <button
          type="button"
          aria-expanded={open}
          aria-controls="applicant-contact"
          onClick={() => setOpen((v) => !v)}
          className="flex h-12 w-full items-center justify-between gap-3 rounded-[16px] px-4 text-[15px] font-semibold tracking-[-0.01em] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          {chat ? tc("otherContacts") : t("applications.contact")}
          <AltArrowDownIcon
            aria-hidden="true"
            className={
              open
                ? "size-4 shrink-0 rotate-180 text-muted-foreground"
                : "size-4 shrink-0 text-muted-foreground"
            }
          />
        </button>
      </h3>
      {open && (
        <div id="applicant-contact" className="px-4 pb-3.5">
          <ApplicantContacts handle={handle} instagram={instagram} reveal />
        </div>
      )}
    </section>
  );
}

/** One of the three numbers under the name (desktop): number over label, centred. */
function Tile({ label: text, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col items-center gap-0.5 rounded-[14px] px-1.5 py-2.5 text-center shadow-control">
      <span className="text-[17px] leading-tight font-semibold tracking-[-0.02em] tabular-nums">{value}</span>
      <span className="text-xs leading-tight [overflow-wrap:anywhere] text-muted-foreground">{text}</span>
    </div>
  );
}

/** Pay type pill colours: paid mint, barter kinds sky, bids sun; unpaid stays grey. */
const PAY_TONE: Record<string, StatusTone> = {
  money: "mint",
  barter: "sky",
  product: "sky",
  service: "sky",
  bid: "sun",
};

/** Label above the number (the creator's numbers row). */
function Stat({ label: text, value }: { label: ReactNode; value: ReactNode }) {
  return (
    <div className="flex min-w-0 flex-col gap-1">
      <span className="text-[13px] [overflow-wrap:anywhere] text-muted-foreground">{text}</span>
      <span className="text-[28px] leading-[1.1] font-semibold tracking-[-0.025em] tabular-nums max-md:text-xl">
        {value}
      </span>
    </div>
  );
}

/** Read-only chips. With `limit`, the rest fold into a "+N" chip that shows them all. */
function Chips({ title, items, limit }: { title: string; items: string[]; limit?: number }) {
  const { t } = useT();
  const [open, setOpen] = useState(false);
  // One extra chip is not worth a "+1": show it instead.
  const folded = limit !== undefined && !open && items.length > limit + 1;
  const shown = folded ? items.slice(0, limit) : items;
  const chip =
    "inline-flex h-7 items-center rounded-full bg-secondary px-2.5 text-[13px] font-medium whitespace-nowrap text-secondary-foreground";
  return (
    <SheetSection title={title}>
      <div className="flex flex-wrap gap-1.5">
        {shown.map((v) => (
          <span key={v} className={chip}>
            {v}
          </span>
        ))}
        {folded && (
          <button
            type="button"
            aria-label={t("applications.showAll")}
            title={t("applications.showAll")}
            onClick={() => setOpen(true)}
            className={`${chip} press text-muted-foreground tabular-nums hover:text-foreground`}
          >
            +{items.length - shown.length}
          </button>
        )}
      </div>
    </SheetSection>
  );
}
