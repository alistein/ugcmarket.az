"use client";

import { cn } from "@/lib/utils";
import {
  Cancel01Icon,
  CancelCircleIcon,
  CheckmarkCircle02Icon,
  InstagramIcon,
  LeftToRightListBulletIcon,
  Search01Icon,
  Settings01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useEffect, useId, useRef, useState } from "react";
import { z } from "zod";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Link } from "@/i18n/navigation";
import { useChat } from "@/features/chat/chat-context";
import { useMe } from "@/features/me/hooks";
import { useIsPhone } from "@/lib/use-is-phone";
import { useUrlState } from "@/lib/use-url-state";
import { useAcceptedSeen } from "../accepted-seen";
import {
  type MyApplication,
  useCreatorNotificationPrefs,
  useMyApplications,
  useUpdateCreatorNotificationPrefs,
} from "../hooks";
import { AcceptedNext, AcceptedTerms } from "./accepted-application";
import { PostsDueBanner } from "./posts-due-banner";
import { ProgressSteps, ProgressSummary, useProgressView } from "./application-progress";

/**
 * Text for comparing in search. Azerbaijani has two letters i (dotted and dotless), and a phone's keyboard
 * or caps lock decides which one gets typed: "LUHIVE" must still find "Luhive", so all four forms count as one.
 */
const fold = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\u0307/g, "")
    .replace(/ı/g, "i");

const FILTERS = ["all", "accepted", "declined"] as const;
type Filter = (typeof FILTERS)[number];
const FILTER_ICONS = {
  all: LeftToRightListBulletIcon,
  accepted: CheckmarkCircle02Icon,
  declined: CancelCircleIcon,
};

const searchSchema = z.object({
  open: z.string().optional().catch(undefined),
  /** Absent: all. */
  filter: z.enum(["accepted", "declined"]).optional().catch(undefined),
});

/**
 * /me/applications: the creator's applications, newest first, each with the brand's result once there is
 * one (spec "Application results for creators", D9): accepted, or declined with the reason and the
 * brand's note. The team's private statuses never show here. The switch decides whether results also
 * come by e-mail (D10). `?open=<id>` (the accept e-mail's button) opens that card and scrolls to it
 * (spec "Collaboration video"); it and `?filter=` are read from the URL on every render. Uses `useSearchParams`:
 * render it inside `<Suspense>`.
 */
export function MyApplications() {
  const t = useTranslations();
  const list = useMyApplications();
  const [{ open: openId, filter = "all" }, setSearch] = useUrlState(searchSchema);
  const { data: me } = useMe();
  const { newCount, markSeen } = useAcceptedSeen(me?.creator?.id, list.data);
  // Looking at the accepted ones is seeing them, also when one arrives meanwhile or a link leads here.
  useEffect(() => {
    if (filter === "accepted") markSeen();
  }, [filter, markSeen]);
  const [settings, setSettings] = useState(false);
  // Typed text, gone on leaving the page: finds an application by the listing's title or the brand.
  const [query, setQuery] = useState("");
  const needle = fold(query.trim());
  const found = (list.data ?? []).filter(
    (a) =>
      (filter === "all" || a.result === filter) &&
      (!needle || fold(`${a.campaign?.title ?? ""} ${a.campaign?.brand?.name ?? ""}`).includes(needle)),
  );
  const count = (result: "accepted" | "declined") =>
    (list.data ?? []).filter((a) => a.result === result).length;

  return (
    <div className="mx-auto flex w-full max-w-3xl flex-col gap-6">
      <div className="flex items-center justify-between gap-3">
        <h1 className="m-0 text-2xl font-semibold tracking-[-0.025em]">{t("pages.creatorApplications")}</h1>
        <Button
          variant="ghost"
          size="icon-lg"
          aria-label={t("myApplications.settings")}
          onClick={() => setSettings(true)}
        >
          <HugeiconsIcon icon={Settings01Icon} strokeWidth={2} className="size-5" aria-hidden="true" />
        </Button>
      </div>
      <SettingsPanel open={settings} onOpenChange={setSettings} />

      {list.isError ? (
        <p role="alert" className="m-0 text-destructive">
          {t("common.loadFailed")}
        </p>
      ) : !list.data ? (
        <div className="flex flex-col gap-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : list.data.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="m-0 text-muted-foreground">{t("myApplications.empty")}</p>
          <Button nativeButton={false} render={<Link href="/campaigns" />}>
            {t("myApplications.browse")}
          </Button>
        </div>
      ) : (
        <div className="flex flex-col gap-3">
          <FilterChips
            value={filter}
            counts={{ accepted: count("accepted"), declined: count("declined") }}
            isNew={newCount > 0}
            // The linked card belongs to the list it was opened in.
            onChange={(f) => setSearch({ filter: f === "all" ? undefined : f, open: undefined })}
          />
          <label className="relative block">
            <span className="sr-only">{t("myApplications.search")}</span>
            <HugeiconsIcon
              icon={Search01Icon}
              strokeWidth={2}
              className="pointer-events-none absolute top-1/2 left-3.5 size-4 -translate-y-1/2 text-muted-foreground"
              aria-hidden="true"
            />
            <input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder={t("myApplications.search")}
              className="h-11 w-full rounded-full bg-muted pr-11 pl-10 text-base outline-none placeholder:text-muted-foreground focus-visible:ring-4 focus-visible:ring-ring/25 [&::-webkit-search-cancel-button]:hidden"
            />
            {query && (
              <button
                type="button"
                aria-label={t("myApplications.clearSearch")}
                onClick={() => setQuery("")}
                className="absolute top-0 right-0 flex size-11 cursor-pointer items-center justify-center rounded-full text-muted-foreground outline-none focus-visible:ring-4 focus-visible:ring-ring/25"
              >
                <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} className="size-4" aria-hidden="true" />
              </button>
            )}
          </label>
          {/* Over the whole list only: under a filter or a search the cards themselves are the answer. */}
          <PostsDueBanner
            applications={list.data}
            hidden={filter !== "all" || !!needle}
            onShowAll={() => setSearch({ filter: "accepted", open: undefined })}
          />
          {found.length === 0 ? (
            <p className="m-0 text-muted-foreground">
              {needle || filter === "all"
                ? t("myApplications.noMatch")
                : t(`myApplications.filter.${filter === "accepted" ? "noAccepted" : "noDeclined"}`)}
            </p>
          ) : (
            <ul className="m-0 flex list-none flex-col gap-3 p-0">
              {found.map((a) => (
                // Keyed by the link too: a card the link points to mounts afresh, open and in view,
                // even on a kept page that comes back with a new ?open=.
                <Row key={a.id === openId ? `${a.id}:open` : a.id} application={a} linked={a.id === openId} />
              ))}
            </ul>
          )}
        </div>
      )}
    </div>
  );
}

/**
 * Everything, accepted, declined. The last two say how many; a red dot on "accepted" until the creator
 * looks at a new one. Phones: three equal columns, the icon and the count over the label, so
 * nothing hides off the screen. No motion: a filter.
 */
function FilterChips({
  value,
  counts,
  isNew,
  onChange,
}: {
  value: Filter;
  counts: { accepted: number; declined: number };
  isNew: boolean;
  onChange: (value: Filter) => void;
}) {
  const t = useTranslations("myApplications.filter");
  return (
    <div role="group" aria-label={t("label")} className="grid grid-cols-3 gap-1.5 sm:flex">
      {FILTERS.map((f) => (
        <button
          key={f}
          type="button"
          aria-pressed={value === f}
          onClick={() => onChange(f)}
          className="relative flex min-h-14 min-w-0 cursor-pointer touch-manipulation flex-col items-center justify-center gap-1 rounded-2xl bg-muted px-1 text-xs font-medium text-muted-foreground outline-none select-none hover:text-foreground focus-visible:ring-3 focus-visible:ring-ring/30 aria-pressed:bg-foreground aria-pressed:text-background sm:min-h-11 sm:flex-row sm:gap-1.5 sm:rounded-full sm:px-4 sm:text-sm"
        >
          <span className="flex items-center gap-1 sm:contents">
            <HugeiconsIcon
              icon={FILTER_ICONS[f]}
              strokeWidth={2}
              className="size-4 shrink-0"
              aria-hidden="true"
            />
            {f !== "all" && <span className="text-sm tabular-nums sm:order-last">{counts[f]}</span>}
          </span>
          <span className="text-center">{t(f)}</span>
          {f === "accepted" && isNew && (
            <span className="absolute -top-0.5 -right-0.5 size-3 rounded-full bg-destructive ring-2 ring-background sm:right-1">
              <span className="sr-only">{t("new")}</span>
            </span>
          )}
        </button>
      ))}
    </div>
  );
}

/**
 * The page's settings: whether results and chat messages also come by e-mail (on unless turned off).
 * A bottom sheet on phones, a centred modal from 768px.
 */
function SettingsPanel({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const t = useTranslations("myApplications");
  const phone = useIsPhone();
  const prefs = useCreatorNotificationPrefs();
  const save = useUpdateCreatorNotificationPrefs();

  const row = (name: "application_results" | "chat_messages", label: string, hint: string) => (
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
      <span className="flex min-w-0 flex-col">
        <span id={`notify-${name}`} className="text-base">
          {label}
        </span>
        <span className="text-xs text-muted-foreground">{hint}</span>
      </span>
      {prefs.data ? (
        <Switch
          aria-labelledby={`notify-${name}`}
          checked={prefs.data[name]}
          onCheckedChange={(on) => save.mutate({ [name]: on })}
        />
      ) : (
        <Skeleton className="h-6 w-10 shrink-0 rounded-full" />
      )}
    </label>
  );
  const body = (
    <div className="flex flex-col gap-4">
      {row("application_results", t("emailSwitch"), t("emailHint"))}
      {/* Left out of the answer until the chat is in the database. */}
      {prefs.data?.chat_messages !== undefined &&
        row("chat_messages", t("emailChatSwitch"), t("emailChatHint"))}
    </div>
  );

  if (phone) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom">
          <SheetHeader className="pb-2">
            <SheetTitle className="text-lg font-semibold">{t("settings")}</SheetTitle>
          </SheetHeader>
          <div className="px-6 pb-6">{body}</div>
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("settings")}</DialogTitle>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}

/** One application card. Exported for the /ui-kit showcase. */
export function Row({
  application: a,
  linked = false,
}: {
  application: MyApplication;
  /** The page was opened on this card (`?open=`): it starts open and is scrolled into view once. */
  linked?: boolean;
}) {
  const t = useTranslations("myApplications");
  const tc = useTranslations("chat");
  const chat = useChat();
  const view = useProgressView(a.progress, a.created_at);
  // Closed at rest (open when linked): the summary row says the latest step, the steps open under it.
  // Only the creator's own toggle is state; until then it follows the link.
  const [toggled, setToggled] = useState<boolean | null>(null);
  const open = toggled ?? linked;
  const toggle = () => setToggled(!open);
  const panel = useId();
  const ref = useRef<HTMLLIElement>(null);
  useEffect(() => {
    if (linked) ref.current?.scrollIntoView({ block: "start" });
  }, [linked]);
  const accepted = a.result === "accepted";
  const brand = a.campaign?.brand?.name ?? "";
  const title = a.campaign?.title || t("untitled");
  // The listing ended before the brand decided: nobody was chosen instead of them (founders, 2026-12-30).
  const expired = a.result_reason === "expired";
  const reason =
    a.result_reason && a.result_reason !== "other" && a.result_reason !== "expired"
      ? t(`reasons.${a.result_reason}`)
      : null;
  const counts = [
    a.selection?.applied != null && t("selection.applied", { count: a.selection.applied }),
    a.selection?.chosen != null && t("selection.chosen", { count: a.selection.chosen }),
  ]
    .filter(Boolean)
    .join(" · ");

  return (
    // The whole card opens the steps; the summary row stays the real control for keyboard and screen readers.
    <li
      ref={ref}
      className="flex min-w-0 cursor-pointer scroll-mt-24 flex-col gap-3 rounded-2xl bg-card p-4 shadow-soft"
      onClick={toggle}
    >
      <div className="flex items-start gap-3">
        <NamedAvatar name={brand || "?"} src={a.campaign?.brand?.logo_url} square />
        <div className="flex min-w-0 flex-1 flex-col">
          <span className="font-medium [overflow-wrap:anywhere]">{title}</span>
          <span className="text-sm text-muted-foreground">
            {[brand, view.status && t(`progress.status.${view.status}`)].filter(Boolean).join(" · ")}
          </span>
        </div>
        <div className="flex shrink-0 flex-col items-end gap-2">
          {a.result === "accepted" ? (
            <Badge variant="mint">{t("accepted")}</Badge>
          ) : a.result === "declined" ? (
            <Badge variant="secondary">{t("declined")}</Badge>
          ) : null}
        </div>
      </div>
      <div className="flex flex-col">
        <ProgressSummary
          progress={a.progress}
          closed={view.closed}
          expired={expired}
          open={open}
          controls={panel}
          onToggle={(e) => {
            e.stopPropagation();
            toggle();
          }}
        />
        {/* Expands and collapses: the row height goes 0fr to 1fr, so the card grows with the steps
            and the same path plays back on close. Always mounted for that; inert while closed. */}
        <div
          id={panel}
          inert={!open}
          className={cn(
            "grid transition-[grid-template-rows,opacity] ease-out motion-reduce:transition-[opacity]",
            open ? "grid-rows-[1fr] opacity-100 duration-250" : "grid-rows-[0fr] opacity-0 duration-200",
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div className="flex flex-col gap-3 px-1 pt-3">
              {accepted && (
                <div className="border-b border-border pb-3">
                  <AcceptedTerms application={a} />
                </div>
              )}
              <ProgressSteps progress={a.progress} closed={view.closed} expired={expired} />
              {view.note && (
                <p className="m-0 flex items-start gap-2 border-t border-border pt-3 text-sm font-medium text-foreground">
                  <HugeiconsIcon
                    icon={InstagramIcon}
                    strokeWidth={2}
                    className="mt-0.5 size-4 shrink-0"
                    aria-hidden="true"
                  />
                  {t(`progress.${view.note}`)}
                </p>
              )}
              {/* Only a published listing opens; a closed or paused one would be "not found". */}
              {a.campaign?.status === "published" && (
                <Button
                  variant="outline"
                  nativeButton={false}
                  className="w-full"
                  render={<Link href={`/campaigns/${a.campaign.id}`} />}
                  onClick={(e) => e.stopPropagation()}
                >
                  {t("openListing")}
                </Button>
              )}
            </div>
          </div>
        </div>
      </div>
      {accepted && <AcceptedNext application={a} />}
      {/* Not decided yet: the brand may have written already, otherwise when the chat opens. */}
      {chat && !a.result && (
        <div className="flex cursor-auto flex-col gap-3" onClick={(e) => e.stopPropagation()}>
          {chat.has(a.id) ? (
            <>
              <p className="m-0 text-sm font-semibold">{tc("brandWrote")}</p>
              <Button className="w-full sm:w-auto sm:self-start" onClick={() => chat.open(a.id)}>
                {tc("open")}
              </Button>
            </>
          ) : (
            <p className="m-0 text-sm text-pretty text-muted-foreground">{tc("waiting")}</p>
          )}
        </div>
      )}
      {/* Declined: how the selection went, then the way on (founders, 2026-12-21). */}
      {a.result === "declined" && (
        <div className="flex flex-col gap-1 text-sm text-muted-foreground">
          <p className="m-0 font-medium text-foreground">
            {t(expired ? "expired.title" : "selection.title")}
          </p>
          {!expired && counts && <p className="m-0 tabular-nums">{counts}</p>}
          {reason && <p className="m-0">{reason}</p>}
          {a.result_note && (
            <p className="m-0 [overflow-wrap:anywhere]">{t("brandNote", { note: a.result_note })}</p>
          )}
          <p className="m-0">
            {t(expired ? "expired.body" : "selection.body")}{" "}
            <Link
              href="/campaigns"
              className="font-medium text-foreground underline underline-offset-2"
              onClick={(e) => e.stopPropagation()}
            >
              {t("selection.link")}
            </Link>
          </p>
        </div>
      )}
    </li>
  );
}
