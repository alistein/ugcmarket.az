"use client";

import {
  ArrowLeft01Icon,
  ArrowUp02Icon,
  CancelCircleIcon,
  AlertCircleIcon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  InstagramIcon,
  Link01Icon,
  MoreHorizontalIcon,
  File02Icon,
  PlayIcon,
  Tick02Icon,
  TickDouble02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { AltArrowLeftIcon } from "@solar-icons/react/linear/alt-arrow-left";
import { ArrowUpIcon } from "@solar-icons/react/linear/arrow-up";
import { CheckCircleIcon } from "@solar-icons/react/linear/check-circle";
import { CheckReadIcon } from "@solar-icons/react/linear/check-read";
import { ClockCircleIcon } from "@solar-icons/react/linear/clock-circle";
import { DangerCircleIcon } from "@solar-icons/react/linear/danger-circle";
import { CloseCircleIcon } from "@solar-icons/react/linear/close-circle";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { LinkIcon } from "@solar-icons/react/linear/link";
import { MenuDotsIcon } from "@solar-icons/react/linear/menu-dots";
import { PlayIcon as SolarPlayIcon } from "@solar-icons/react/linear/play";
import { UnreadIcon } from "@solar-icons/react/linear/unread";
import { useLocale, useTranslations } from "next-intl";
import {
  type FormEvent,
  type KeyboardEvent,
  type ReactNode,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import { toast } from "sonner";
import { formatDate, formatTime } from "@/components/dashboard/format";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Skeleton } from "@/components/ui/skeleton";
import { formatAmount } from "@/features/campaigns/components/listing-card";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { useKeyboardInset } from "@/lib/use-keyboard-inset";
import { cn } from "@/lib/utils";
import { CHAT_TEXT_MAX } from "@/schemas/chat";
import { useDraft } from "../chat-context";
import { linkify } from "../linkify";
import type { OutboxItem } from "../merge";
import type { ChatListing, ChatMessage, ChatSide, ChatSummary } from "../types";
import { ReportDialog, type ReportInput } from "./report-dialog";

/** Room for the action (accept, the result, the video link) in the chat's top bar; below this it joins the listing. */
const WIDE = "(min-width: 1100px)";
const useWide = () =>
  useSyncExternalStore(
    (onChange) => {
      const mq = window.matchMedia(WIDE);
      mq.addEventListener("change", onChange);
      return () => mq.removeEventListener("change", onChange);
    },
    () => window.matchMedia(WIDE).matches,
    () => true,
  );

/** The dashboard draws with Solar, the creator's screens with Hugeicons (AGENTS.md, UI kit). */
function Glyph({
  name,
  side,
  className = "size-5",
}: {
  name:
    | "back"
    | "send"
    | "menu"
    | "check"
    | "declined"
    | "link"
    | "play"
    | "listing"
    | "sent"
    | "seen"
    | "sending"
    | "failed";
  side: ChatSide;
  className?: string;
}) {
  if (side === "brand") {
    const Solar = {
      back: AltArrowLeftIcon,
      send: ArrowUpIcon,
      menu: MenuDotsIcon,
      check: CheckCircleIcon,
      declined: CloseCircleIcon,
      link: LinkIcon,
      play: SolarPlayIcon,
      listing: DocumentTextIcon,
      sent: UnreadIcon,
      seen: CheckReadIcon,
      sending: ClockCircleIcon,
      failed: DangerCircleIcon,
    }[name];
    return <Solar aria-hidden="true" className={className} />;
  }
  const icon = {
    back: ArrowLeft01Icon,
    send: ArrowUp02Icon,
    menu: MoreHorizontalIcon,
    check: CheckmarkCircle02Icon,
    declined: CancelCircleIcon,
    link: Link01Icon,
    play: PlayIcon,
    listing: File02Icon,
    sent: Tick02Icon,
    seen: TickDouble02Icon,
    sending: Clock01Icon,
    failed: AlertCircleIcon,
  }[name];
  return <HugeiconsIcon icon={icon} strokeWidth={2} className={className} aria-hidden="true" />;
}

/**
 * One chat: who it is with, the listing it is about, the messages and the field. The same on both sides;
 * `side` decides whose messages sit on the right. Nothing animates: messages come and go all day.
 * Message text never goes into session replays (`ph-no-capture`).
 */
export function ChatThread({
  chat,
  side,
  onBack,
  onSend,
  onReport,
  onPerson,
  onAddVideo,
  onOpenVideo,
  action,
  embedded = false,
  state,
  locked,
  outbox = [],
  onResend,
  onDiscard,
  onAtEnd,
  onInstagram,
  className,
}: {
  chat: ChatSummary;
  side: ChatSide;
  /** Phones: back to the list. */
  onBack?: () => void;
  onSend: (text: string) => void;
  /** None: nothing to report yet, so no menu. */
  onReport?: (input: ReportInput) => void;
  /** The name and photo on top are a button to the person's details. */
  onPerson?: () => void;
  /** Creator: the button on the brand's request for the video link. */
  onAddVideo?: () => void;
  /** Brand: the post's card opens the applicant's posts tab. Without it the card links to Instagram. */
  onOpenVideo?: () => void;
  /** Right of the listing's name: accept, the result, or the video link. */
  action?: ReactNode;
  /** Inside the applicant sheet, which already names the person and the listing: one slim bar on top. */
  embedded?: boolean;
  /** `chat` is only its row in the list: the messages are still loading, or could not be loaded. */
  state?: "loading" | "error";
  /** Why this side cannot write although the chat is open: shown instead of the field. */
  locked?: string;
  /** Written here and not on the server yet: on their way, or not sent. */
  outbox?: OutboxItem[];
  onResend?: (clientId: string) => void;
  onDiscard?: (clientId: string) => void;
  /** Whether the newest message is on screen, each time that changes. */
  onAtEnd?: (atEnd: boolean) => void;
  onInstagram?: () => void;
  className?: string;
}) {
  const t = useTranslations("chat");
  // iPhones lay the keyboard over the page: the field moves up above it.
  const keyboard = useKeyboardInset();
  const readOnly = chat.closed ? t("closed") : chat.waiting ? t("waiting") : locked;
  const [reporting, setReporting] = useState(false);
  const wide = useWide();

  const menu = onReport && (
    <DropdownMenu>
      <DropdownMenuTrigger
        render={<Button variant="ghost" size="icon-lg" className="-mr-2" aria-label={t("menu")} />}
      >
        <Glyph name="menu" side={side} />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={4} className="w-auto">
        <DropdownMenuItem
          variant="destructive"
          className="max-md:min-h-11"
          onClick={() => setReporting(true)}
        >
          {t("report.action")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );

  return (
    <section
      aria-label={chat.name}
      className={cn("ph-no-capture flex min-h-0 min-w-0 flex-col bg-card", className)}
      style={keyboard ? { paddingBottom: keyboard } : undefined}
    >
      {embedded ? (
        <header className="flex min-h-12 shrink-0 items-center gap-3 border-b border-border px-4 py-1">
          <span className="min-w-0 flex-1 truncate text-[13px] text-muted-foreground">
            {chat.reply_time && t(`reply.${chat.reply_time}`)}
          </span>
          {action}
          {menu}
        </header>
      ) : (
        <>
          <header className="flex shrink-0 items-center gap-2.5 border-b border-border px-4 py-2.5 max-md:pt-[calc(0.625rem+env(safe-area-inset-top))] max-md:pl-1.5">
            <Button
              variant="ghost"
              size="icon-lg"
              className="-mr-1.5 md:hidden"
              aria-label={t("back")}
              onClick={onBack}
            >
              <Glyph name="back" side={side} />
            </Button>
            <div className="relative mr-auto flex min-w-0 items-center gap-2.5">
              <NamedAvatar name={chat.name} src={chat.avatar_url} square={side === "creator"} single />
              <div className="flex min-w-0 flex-col">
                <h2 className="m-0 flex min-w-0 text-[15px] leading-tight font-semibold tracking-[-0.01em]">
                  {onPerson ? (
                    // The ::after makes the photo and the line below part of the same button.
                    <button
                      type="button"
                      title={t("person")}
                      aria-label={`${chat.name}, ${t("person")}`}
                      aria-haspopup="dialog"
                      onClick={onPerson}
                      className="min-w-0 truncate outline-none after:absolute after:-inset-x-1.5 after:-inset-y-1.5 after:rounded-xl hover:underline focus-visible:after:ring-3 focus-visible:after:ring-ring/50"
                    >
                      {chat.name}
                    </button>
                  ) : (
                    <span className="truncate">{chat.name}</span>
                  )}
                </h2>
                <span className="truncate text-xs text-muted-foreground">
                  {chat.reply_time && t(`reply.${chat.reply_time}`)}
                </span>
              </div>
            </div>
            {wide && action}
            {chat.instagram && (
              <Button
                variant="ghost"
                size="icon-lg"
                aria-label={t("instagram")}
                title={t("instagram")}
                className="-mr-2"
                nativeButton={false}
                render={
                  <a
                    href={`https://www.instagram.com/${chat.instagram}/`}
                    target="_blank"
                    rel="noopener noreferrer nofollow"
                    onClick={onInstagram}
                  />
                }
              >
                <HugeiconsIcon
                  icon={InstagramIcon}
                  strokeWidth={1.75}
                  className="size-5"
                  aria-hidden="true"
                />
              </Button>
            )}
            {menu}
          </header>

          <PinnedListing listing={chat.listing} side={side} action={!wide && action} />
        </>
      )}

      {state === "loading" ? (
        <MessagesSkeleton />
      ) : state === "error" ? (
        <LoadError />
      ) : (
        <Messages
          key={chat.id}
          chat={chat}
          side={side}
          outbox={outbox}
          onResend={readOnly ? undefined : onResend}
          onDiscard={onDiscard}
          onAtEnd={onAtEnd}
          onAddVideo={chat.closed ? undefined : onAddVideo}
          onOpenVideo={onOpenVideo}
        />
      )}

      {readOnly ? (
        <ReadOnlyNote key={`note-${chat.id}`} id={chat.id} text={readOnly} />
      ) : (
        // Keyed by the chat: another one starts with its own draft.
        <Composer key={`field-${chat.id}`} id={chat.id} side={side} onSend={onSend} />
      )}
      {onReport && <ReportDialog open={reporting} onOpenChange={setReporting} onSubmit={onReport} />}
    </section>
  );
}

/** Nothing is known yet, not even who it is with (a link straight to the chat). */
export function ThreadSkeleton({
  side,
  embedded = false,
  error = false,
  onBack,
  className,
}: {
  side: ChatSide;
  embedded?: boolean;
  error?: boolean;
  onBack?: () => void;
  className?: string;
}) {
  const t = useTranslations("chat");
  return (
    <section
      aria-label={t("title")}
      aria-busy={!error}
      className={cn("flex min-h-0 min-w-0 flex-col bg-card", className)}
    >
      {!embedded && (
        <header className="flex min-h-15 shrink-0 items-center gap-2.5 border-b border-border px-4 py-2.5 max-md:pt-[calc(0.625rem+env(safe-area-inset-top))] max-md:pl-1.5">
          <Button
            variant="ghost"
            size="icon-lg"
            className="-mr-1.5 md:hidden"
            aria-label={t("back")}
            onClick={onBack}
          >
            <Glyph name="back" side={side} />
          </Button>
          {!error && (
            <>
              <Skeleton className="size-8 rounded-full" />
              <Skeleton className="h-4 w-36 rounded-full" />
            </>
          )}
        </header>
      )}
      {error ? <LoadError /> : <MessagesSkeleton />}
    </section>
  );
}

function MessagesSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="flex min-h-0 flex-1 flex-col justify-end gap-2 overflow-hidden bg-muted/40 px-4 py-4 md:px-6"
    >
      <Skeleton className="h-15 w-3/5 max-w-80 rounded-2xl" />
      <Skeleton className="h-10 w-2/5 max-w-56 self-end rounded-2xl" />
      <Skeleton className="h-10 w-1/2 max-w-64 rounded-2xl" />
    </div>
  );
}

function LoadError() {
  const t = useTranslations("common");
  return (
    <div className="flex min-h-0 flex-1 items-center justify-center bg-muted/40 p-6">
      <p role="alert" className="m-0 text-center text-sm text-pretty text-destructive">
        {t("loadFailed")}
      </p>
    </div>
  );
}

/** The pay, the content and the deadline in one line. */
function useFacts() {
  const tc = useTranslations("campaign.card");
  const tt = useTranslations("taxonomy");
  const locale = useLocale() as Locale;
  return (l: ChatListing) =>
    [
      // A bid: the creator's own price.
      (l.compensation_type === "money" || l.compensation_type === "bid") && l.compensation_value
        ? `${formatAmount(l.compensation_value, locale)} ${l.currency}`
        : tt(`compensation.${l.compensation_type}` as never),
      (l.gift_type === "product" || l.gift_type === "service") && tc(`gift.${l.gift_type}`),
      ...l.deliverables.map((d) => `${d.count} ${tt(`formats.${d.format}` as never)}`),
      l.deadline && tc("deadline", { date: formatDate(l.deadline, locale) }),
    ]
      .filter(Boolean)
      .join(" · ");
}

/**
 * What the two are talking about, pinned under the name like a pinned message: the listing, its pay, content
 * and deadline in one low bar that stays while the messages scroll (founders, 2026-12-22). It opens the
 * listing; for a creator their application, because a closed listing has no page any more.
 */
function PinnedListing({
  listing: l,
  side,
  action,
}: {
  listing: ChatListing;
  side: ChatSide;
  action?: ReactNode;
}) {
  const t = useTranslations("chat");
  const facts = useFacts();
  return (
    <div className="flex min-h-10 shrink-0 items-center gap-3 border-b border-border px-4 py-1.5 max-md:min-h-12">
      <Link
        href={
          side === "brand" ? `/brand/campaigns?open=${l.id}` : `/me/applications?open=${l.application_id}`
        }
        title={t(side === "brand" ? "viewListing" : "viewApplication")}
        className="group flex min-w-0 flex-1 items-center gap-2.5 rounded-md text-left text-[13px] outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
      >
        <Glyph name="listing" side={side} className="size-[18px] shrink-0 text-muted-foreground" />
        <span className="flex min-w-0 flex-1 flex-col lg:flex-row lg:items-baseline lg:gap-2.5">
          <span className="truncate font-medium group-hover:underline">{l.title}</span>
          <span className="min-w-0 truncate text-xs text-muted-foreground tabular-nums lg:shrink-[9]">
            {facts(l)}
          </span>
        </span>
      </Link>
      {action}
    </div>
  );
}

/** This close to the end still counts as reading the newest message. */
const END_SLACK = 80;

function Messages({
  chat,
  side,
  outbox,
  onResend,
  onDiscard,
  onAtEnd,
  onAddVideo,
  onOpenVideo,
}: {
  chat: ChatSummary;
  side: ChatSide;
  outbox: OutboxItem[];
  onResend?: (clientId: string) => void;
  onDiscard?: (clientId: string) => void;
  onAtEnd?: (atEnd: boolean) => void;
  onAddVideo?: () => void;
  onOpenVideo?: () => void;
}) {
  const t = useTranslations("chat");
  const lang = useLocale() as Locale;
  const box = useRef<HTMLDivElement>(null);
  const count = chat.messages.length;
  const last = chat.messages.at(-1);
  const request = chat.messages.findLast((m) => m.kind === "video_request");
  // The newest message is what the reader came for: opened at the end, and kept there as messages arrive.
  // Reading further up, they stay where they are and a button says there is something new.
  const [atEnd, setAtEnd] = useState(true);
  const stuck = useRef(true);
  const toEnd = () => {
    stuck.current = true;
    if (box.current) box.current.scrollTop = box.current.scrollHeight;
  };
  const wroteLast = last?.side === side;
  useLayoutEffect(() => {
    if (stuck.current || wroteLast) toEnd();
  }, [count, wroteLast]);
  // What I write always comes into view.
  const waiting = outbox.length;
  useLayoutEffect(() => {
    if (waiting > 0) toEnd();
  }, [waiting]);
  // The keyboard and a growing field take height from the messages: the end stays in view.
  useEffect(() => {
    const el = box.current;
    if (!el) return;
    const observer = new ResizeObserver(() => {
      if (stuck.current) el.scrollTop = el.scrollHeight;
    });
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  useEffect(() => onAtEnd?.(atEnd), [atEnd, onAtEnd]);
  const onScroll = () => {
    const el = box.current;
    // Hidden with its page: no size, so it says nothing about the reader.
    if (!el || el.clientHeight === 0) return;
    stuck.current = el.scrollHeight - el.scrollTop - el.clientHeight < END_SLACK;
    setAtEnd(stuck.current);
  };

  const dayOf = (iso: string) => new Date(iso).toDateString();
  const label = (iso: string) => {
    const now = new Date();
    if (dayOf(iso) === now.toDateString()) return t("today");
    now.setDate(now.getDate() - 1);
    return dayOf(iso) === now.toDateString() ? t("yesterday") : formatDate(iso, lang);
  };

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={box}
        onScroll={onScroll}
        role="log"
        tabIndex={0}
        aria-label={chat.name}
        className="flex min-h-0 flex-1 flex-col gap-0.5 overflow-y-auto overscroll-contain bg-muted/40 px-4 py-4 outline-none focus-visible:ring-3 focus-visible:ring-ring/30 focus-visible:ring-inset md:px-6"
      >
        {/* Pushes a short chat down to the field; a plain justify-end would cut the top off a long one. */}
        <div className="mt-auto" aria-hidden="true" />
        {count + waiting === 0 && (
          <p className="m-0 my-auto text-center text-sm text-muted-foreground">{t("start")}</p>
        )}
        {chat.messages.map((m, i) => {
          const before = chat.messages[i - 1];
          const newDay = !before || dayOf(before.created_at) !== dayOf(m.created_at);
          // Messages in a row from one side stand close together; only the first one has the pointed corner.
          const first = newDay || m.application || before.kind !== "text" || before.side !== m.side;
          return (
            <div key={m.id} className="flex flex-col gap-1">
              {newDay && (
                <span className="self-center py-2 text-xs text-muted-foreground">{label(m.created_at)}</span>
              )}
              {m.application && (
                <span className="flex max-w-full items-center gap-1.5 self-center px-2 py-2 text-xs text-muted-foreground">
                  <Glyph name="listing" side={side} className="size-4 shrink-0" />
                  {t("application")}
                </span>
              )}
              {m.kind === "text" ? (
                <Bubble
                  message={m}
                  first={first}
                  side={side}
                  state={
                    chat.other_read_at && Date.parse(m.created_at) <= Date.parse(chat.other_read_at)
                      ? "seen"
                      : "sent"
                  }
                />
              ) : (
                <EventNote
                  kind={m.kind}
                  side={side}
                  name={chat.name}
                  expired={chat.expired}
                  postUrl={chat.listing.post_url}
                  // Asked twice: only the last request has the button.
                  onAddVideo={m === request ? onAddVideo : undefined}
                  onOpenVideo={onOpenVideo}
                />
              )}
            </div>
          );
        })}
        {outbox.map((o, i) => (
          <div key={o.client_id} className="flex flex-col gap-1">
            <Bubble
              message={{ id: o.client_id, kind: "text", side, text: o.text, created_at: o.created_at }}
              first={i === 0 && !(last?.kind === "text" && last.side === side && !last.application)}
              side={side}
              state={o.failed ? "failed" : "sending"}
            />
            {o.failed && (
              <p
                role="alert"
                className="m-0 flex flex-wrap items-center justify-end gap-x-3 pb-1 text-xs text-destructive"
              >
                {t("notSent")}
                {onResend && (
                  <button type="button" className={FAILED_ACTION} onClick={() => onResend(o.client_id)}>
                    {t("resend")}
                  </button>
                )}
                {onDiscard && (
                  <button type="button" className={FAILED_ACTION} onClick={() => onDiscard(o.client_id)}>
                    {t("discard")}
                  </button>
                )}
              </p>
            )}
          </div>
        ))}
      </div>
      {!atEnd && chat.unread > 0 && (
        <Button
          variant="outline"
          size="sm"
          className="absolute bottom-3 left-1/2 -translate-x-1/2 shadow-(--shadow-raised) max-md:h-11"
          onClick={toEnd}
        >
          {t("newMessages")}
        </Button>
      )}
    </div>
  );
}

const FAILED_ACTION =
  "font-medium text-foreground underline-offset-2 outline-none hover:underline focus-visible:underline max-md:min-h-11";

/**
 * The time sits inside the bubble, at the end of the last line when there is room. On my own messages it is
 * followed by WhatsApp's marks: one tick for sent, two blue ones once the other side has seen it in the chat.
 */
function Bubble({
  message: m,
  side,
  state,
  first,
}: {
  message: ChatMessage;
  side: ChatSide;
  state: "sending" | "failed" | "sent" | "seen";
  first: boolean;
}) {
  const t = useTranslations("chat");
  const mine = m.side === side;
  return (
    <div
      className={cn(
        "flow-root w-fit max-w-[82%] rounded-2xl px-3 py-2 text-[15px] leading-snug [overflow-wrap:anywhere] md:max-w-[min(75%,560px)]",
        mine ? "self-end bg-foreground text-background" : "self-start bg-card shadow-(--shadow-soft)",
        first && (mine ? "mt-2 rounded-tr-sm" : "mt-2 rounded-tl-sm"),
      )}
    >
      <span className="whitespace-pre-line">
        {linkify(m.text).map((part, i) =>
          part.href ? (
            <a
              key={i}
              href={part.href}
              target="_blank"
              rel="noopener noreferrer nofollow"
              className="underline underline-offset-2 outline-none focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              {part.text}
            </a>
          ) : (
            part.text
          ),
        )}
      </span>
      <span
        className={cn(
          "float-right mt-1 ml-3 inline-flex h-4 items-center gap-1 text-xs leading-none tabular-nums",
          mine ? "text-background/65" : "text-muted-foreground",
        )}
      >
        {[m.author, formatTime(m.created_at)].filter(Boolean).join(" · ")}
        {mine && (
          <span
            role="img"
            aria-label={t(state === "failed" ? "notSent" : state)}
            title={t(state === "failed" ? "notSent" : state)}
            className={cn(state === "seen" && "text-[oklch(0.78_0.13_235)]")}
          >
            <Glyph name={state} side={side} className="size-4" />
          </span>
        )}
      </span>
    </div>
  );
}

/** What the platform writes itself: the brand accepted, declined or asked for the video link, or the video is up. */
function EventNote({
  kind,
  side,
  name,
  expired,
  postUrl,
  onAddVideo,
  onOpenVideo,
}: {
  kind: Exclude<ChatMessage["kind"], "text">;
  side: ChatSide;
  name: string;
  /** Declined because the listing ended with no decision (creator). */
  expired?: boolean;
  postUrl?: string | null;
  onAddVideo?: () => void;
  onOpenVideo?: () => void;
}) {
  const t = useTranslations("chat.event");
  if (kind === "video") {
    const card =
      "my-2 flex w-full max-w-sm items-center gap-3 self-center rounded-2xl bg-card p-2.5 text-left shadow-control outline-none [transition:scale_160ms_var(--ease-out)] focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.97]";
    const content = (
      <>
        <span className="flex h-16 w-12 shrink-0 items-center justify-center rounded-lg bg-muted text-muted-foreground">
          <Glyph name="play" side={side} />
        </span>
        <span className="flex min-w-0 flex-col">
          <span className="text-sm font-semibold">
            {t(side === "creator" ? "videoCreator" : "videoBrand")}
          </span>
          <span className="truncate text-[13px] text-muted-foreground">{t("videoOpen")}</span>
        </span>
      </>
    );
    // The brand stays here: the post with its numbers is in the applicant's window (founders, 2026-12-23).
    return onOpenVideo ? (
      <button type="button" onClick={onOpenVideo} className={cn(card, "cursor-pointer")}>
        {content}
      </button>
    ) : (
      <a href={postUrl ?? undefined} target="_blank" rel="noopener noreferrer nofollow" className={card}>
        {content}
      </a>
    );
  }
  if (kind === "video_request")
    return (
      <div className="mx-auto flex max-w-[360px] flex-col items-center gap-1 px-2 py-3 text-center">
        <span className="text-muted-foreground">
          <Glyph name="link" side={side} />
        </span>
        <p className="m-0 text-sm font-semibold text-balance">
          {t(side === "creator" ? "requestCreator" : "requestBrand", { name })}
        </p>
        {/* Answered: the video's own card further down says the rest. */}
        {!postUrl && (
          <>
            <p className="m-0 text-[13px] text-pretty text-muted-foreground">
              {t(side === "creator" ? "requestCreatorBody" : "requestBrandBody")}
            </p>
            {onAddVideo && (
              <Button variant="outline" size="sm" className="mt-2 max-md:h-11" onClick={onAddVideo}>
                {t("requestAdd")}
              </Button>
            )}
          </>
        )}
      </div>
    );
  return (
    <div className="mx-auto flex max-w-[360px] flex-col items-center gap-1 px-2 py-3 text-center">
      {/* Declined stays grey: news, not an error (founders, 2026-12-22). */}
      <span className={kind === "accepted" ? "text-mint-ink" : "text-muted-foreground"}>
        <Glyph name={kind === "accepted" ? "check" : "declined"} side={side} />
      </span>
      <p className="m-0 text-sm font-semibold text-balance">
        {t(`${kind}${side === "creator" ? "Creator" : "Brand"}`, { name })}
      </p>
      <p className="m-0 text-[13px] text-pretty text-muted-foreground">
        {kind === "declined" && expired
          ? t("expiredCreatorBody", { name })
          : t(`${kind}${side === "creator" ? "CreatorBody" : "BrandBody"}`, { name })}
      </p>
    </div>
  );
}

/**
 * Instead of the field, and why. Closed while something was being written: the words stay, to copy or to
 * throw away.
 */
function ReadOnlyNote({ id, text }: { id: string; text: string }) {
  const t = useTranslations("chat");
  const [draft, setDraft] = useDraft(id);
  const copy = () =>
    navigator.clipboard.writeText(draft).then(
      () => toast.success(t("copied")),
      () => toast.error(t("copyFailed")),
    );
  return (
    <div className="flex shrink-0 flex-col gap-2 border-t border-border px-4 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-center text-sm text-muted-foreground">
      <p className="m-0 text-pretty">{text}</p>
      {draft.trim() && (
        <>
          <textarea
            readOnly
            value={draft}
            rows={1}
            aria-label={t("draftLeft")}
            className="field-sizing-content max-h-32 min-h-11 w-full resize-none rounded-[22px] bg-muted px-4 py-2.5 text-left text-base leading-6 text-foreground outline-none focus-visible:ring-4 focus-visible:ring-ring/15"
          />
          <div className="flex flex-wrap items-center justify-center gap-2">
            <span>{t("draftLeft")}</span>
            <Button variant="outline" size="sm" className="max-md:h-11" onClick={copy}>
              {t("copy")}
            </Button>
            <Button variant="ghost" size="sm" className="max-md:h-11" onClick={() => setDraft("")}>
              {t("discard")}
            </Button>
          </div>
        </>
      )}
    </div>
  );
}

function Composer({ id, side, onSend }: { id: string; side: ChatSide; onSend: (text: string) => void }) {
  const t = useTranslations("chat");
  const [text, setText] = useDraft(id);
  const send = () => {
    if (!text.trim()) return;
    onSend(text.trim());
    setText("");
  };
  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    send();
  };
  // Enter sends on a real keyboard. On a touch keyboard it stays a new line, next to the send button.
  const onKeyDown = (e: KeyboardEvent) => {
    if (e.key !== "Enter" || e.shiftKey || e.nativeEvent.isComposing) return;
    if (window.matchMedia("(pointer: coarse)").matches) return;
    e.preventDefault();
    send();
  };
  return (
    <form
      onSubmit={onSubmit}
      className="flex shrink-0 items-end gap-2 border-t border-border px-3 pt-2.5 pb-[calc(0.625rem+env(safe-area-inset-bottom))]"
    >
      <textarea
        value={text}
        onChange={(e) => setText(e.target.value)}
        onKeyDown={onKeyDown}
        rows={1}
        maxLength={CHAT_TEXT_MAX}
        aria-label={t("placeholder")}
        placeholder={t("placeholder")}
        className="field-sizing-content max-h-32 min-h-11 min-w-0 flex-1 resize-none rounded-[22px] bg-muted px-4 py-2.5 text-base leading-6 outline-none placeholder:text-muted-foreground focus-visible:ring-4 focus-visible:ring-ring/15"
      />
      <Button type="submit" size="icon-lg" aria-label={t("send")} disabled={!text.trim()}>
        <Glyph name="send" side={side} />
      </Button>
    </form>
  );
}
