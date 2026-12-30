"use client";

import { NotesIcon as NotesBoldIcon } from "@solar-icons/react/bold/notes";
import { ChatRoundLineIcon } from "@solar-icons/react/linear/chat-round-line";
import { CheckIcon } from "@solar-icons/react/linear/check";
import { CheckCircleIcon } from "@solar-icons/react/linear/check-circle";
import { CloseCircleIcon } from "@solar-icons/react/linear/close-circle";
import { DocumentTextIcon } from "@solar-icons/react/linear/document-text";
import { VideoFramePlayVerticalIcon } from "@solar-icons/react/linear/video-frame-play-vertical";
import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Avatar } from "@/components/dashboard/avatar";
import { formatDate, formatMoney, formatNumber, formatPercent } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { StatusPill } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useChat } from "@/features/chat/chat-context";
import { UnreadBadge } from "@/features/chat/components/unread-badge";
import { cn } from "@/lib/utils";
import { type ApplicationResult, normalizeCategories } from "@/schemas";
import type { BrandApplication } from "../../hooks";
import {
  type applicantNumbers,
  BRAND_STATUS_TONE,
  canShortlist,
  isDecided,
  showsStatus,
} from "./application-lib";
import { HiddenApplicant } from "./hidden-applicant";
import { ShortlistButton } from "./shortlist-button";

export type ApplicantRow = BrandApplication & ReturnType<typeof applicantNumbers>;

/**
 * The inbox on desktop (founders, 2026-12-18): one tall row per applicant instead of a table, so a
 * creator can be judged without opening them. Who they are, their numbers, their
 * directions and the listing they applied to (what they wrote is in the sheet and the chat); on the right the chat, where it exists, the
 * shortlist (its button asks for a note) and the two results: not a fit and accept. A row with
 * a note says so beside the name and shows the note under it. The row itself opens the applicant's sheet. Nothing animates: a work list.
 * Creators not accepted on a listing that is over are blurred rows with the reason (`HiddenApplicant`).
 */
export function ApplicantList({
  rows,
  loading,
  selectedId,
  busy,
  canDecide,
  onOpen,
  onResult,
  onShortlist,
}: {
  rows: ApplicantRow[] | undefined;
  loading: boolean;
  selectedId: string | undefined;
  /** A status change is being saved: the row buttons wait. */
  busy: boolean;
  /** False: the brand is not approved, so there is nothing to accept or decline yet. */
  canDecide: boolean;
  onOpen: (a: ApplicantRow) => void;
  /** Accepting and declining tell the creator, so the page asks first. */
  onResult: (a: ApplicantRow, result: ApplicationResult) => void;
  /** Asks whether to add a note, then saves. */
  onShortlist: (a: ApplicantRow) => void;
}) {
  const { t, lang } = useT();
  const tm = useTranslations("campaign.mine");
  const tt = useTranslations("taxonomy");
  const tc = useTranslations("chat");
  const chat = useChat()?.sheet;
  const label = (group: "categories" | "cities", v: string) =>
    tt.has(`${group}.${v}` as never) ? tt(`${group}.${v}` as never) : v;

  if (loading || !rows)
    return (
      <ul aria-hidden="true" className="m-0 flex list-none flex-col p-0">
        {Array.from({ length: 4 }, (_, i) => (
          <li key={i} className="flex gap-4 border-t border-border/70 px-6 py-5 first:border-t-0">
            <Skeleton className="size-12 shrink-0 rounded-full" />
            <div className="flex flex-1 flex-col gap-3">
              <Skeleton className="h-4 w-48 rounded-full" />
              <Skeleton className="h-3.5 w-72 rounded-full" />
              <Skeleton className="h-3.5 w-full max-w-[520px] rounded-full" />
            </div>
          </li>
        ))}
      </ul>
    );
  if (rows.length === 0)
    return <p className="m-0 px-6 py-5 text-muted-foreground">{t("common.noResults")}</p>;

  return (
    <ul aria-label={t("nav.applications")} className="m-0 flex list-none flex-col p-0">
      {rows.map((a) => {
        if (a.hidden)
          return (
            <li key={a.id} className="border-t border-border/70 first:border-t-0">
              <HiddenApplicant application={a} reason={a.hidden} withListing className="px-6 py-5" />
            </li>
          );
        const c = a.creator;
        const decided = isDecided(a);
        // Every direction, the ones the listing asks for first: that match is why they applied here.
        const wanted = new Set(normalizeCategories(a.campaign.category ? [a.campaign.category] : []));
        const own = c?.categories ?? [];
        const known = normalizeCategories(own);
        const chips = [
          ...known.map((v) => ({ key: v as string, match: wanted.has(v) })),
          // Values outside today's list (old rows) still show, after the known ones.
          ...own.filter((v) => !normalizeCategories([v]).length).map((v) => ({ key: v, match: false })),
        ].sort((x, y) => Number(y.match) - Number(x.match));
        const stats: { key: string; value: ReactNode; label: string }[] = [
          { key: "followers", value: formatNumber(a.followers), label: t("applications.col.followers") },
          ...(a.engagement !== null
            ? [{ key: "er", value: formatPercent(a.engagement, 1), label: t("applications.engagement") }]
            : []),
          ...(a.bid_amount !== null
            ? [{ key: "bid", value: formatMoney(a.bid_amount), label: t("applications.col.bid") }]
            : []),
        ];
        const who = [a.handle ? `@${a.handle}` : null, c?.city ? label("cities", c.city) : null].filter(
          Boolean,
        );
        // On the shortlist the button already says so.
        const status = showsStatus(a) && a.brand_status !== "shortlisted" && (
          <StatusPill size="sm" tone={BRAND_STATUS_TONE[a.brand_status]} className="shrink-0">
            {t(`applications.status.${a.brand_status}`)}
          </StatusPill>
        );
        return (
          <li key={a.id} className="border-t border-border/70 first:border-t-0">
            <article
              role="button"
              tabIndex={0}
              aria-pressed={selectedId === a.id}
              onClick={() => onOpen(a)}
              onKeyDown={(e) => {
                if (e.target !== e.currentTarget) return;
                if (e.key === "Enter" || e.key === " ") {
                  e.preventDefault();
                  onOpen(a);
                }
              }}
              className={cn(
                "flex cursor-pointer gap-4 px-6 py-5 transition-colors duration-150 outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-inset",
                "[@media(hover:hover)_and_(pointer:fine)]:hover:bg-[color-mix(in_oklch,var(--card),var(--muted)_60%)]",
                selectedId === a.id && "bg-muted",
              )}
            >
              <span className="relative size-12 shrink-0">
                <Avatar name={c?.display_name || "?"} src={c?.avatar_url} size={48} />
                {!a.brand_seen_at && (
                  <span
                    role="img"
                    aria-label={t("applications.unseen")}
                    className="absolute -top-0.5 -left-0.5 size-3 rounded-full bg-destructive ring-2 ring-card"
                  />
                )}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-2.5">
                <div className={"flex flex-wrap items-start justify-between gap-4 gap-y-2.5"}>
                  {/* There are up to four buttons: on narrow screens they go under the name, not over it. */}
                  <div className={"flex min-w-0 flex-1 basis-56 flex-col gap-0.5"}>
                    <div className="flex min-w-0 items-center gap-2">
                      <h3 className="m-0 truncate text-[15px] leading-6 font-semibold">
                        {c?.display_name || "–"}
                      </h3>
                      {!(chat && decided) && status}
                      {a.brand_note && (
                        <StatusPill size="sm" tone="sky" className="shrink-0">
                          {t("applications.hasNote")}
                        </StatusPill>
                      )}
                      {a.posts?.[0] && <VideoMark seen={!!a.posts[0].seen_by_brand_at} />}
                    </div>
                    {who.length > 0 && (
                      <span className="truncate text-[13px] text-muted-foreground">{who.join(" · ")}</span>
                    )}
                  </div>
                  {/* The buttons act on their own: a click or a key on them never opens the row. */}
                  <div
                    className="flex shrink-0 items-center gap-2"
                    onClick={(e) => e.stopPropagation()}
                    onKeyDown={(e) => e.stopPropagation()}
                  >
                    {/* Decided: the result stands where the two answers were, beside the chat (founders, 2026-12-22). */}
                    {chat && decided && status}
                    {/* Every applicant, decided ones too: straight to the chat's tab in their sheet. */}
                    {chat && (
                      <Button
                        variant="outline"
                        size="dash"
                        className="relative"
                        onClick={() => {
                          onOpen(a);
                          chat.show(a.id);
                        }}
                      >
                        <ChatRoundLineIcon aria-hidden="true" className="size-[18px]" />
                        {tc("title")}
                        <UnreadBadge count={chat.unread(a.id)} />
                        {/* The same dot as on the photo, which already names it for screen readers. */}
                        {!a.brand_seen_at && (
                          <span
                            aria-hidden="true"
                            className="absolute -top-0.5 -left-0.5 size-3 rounded-full bg-destructive ring-2 ring-card"
                          />
                        )}
                      </Button>
                    )}
                    {canShortlist(a) && (
                      <ShortlistButton
                        asNote
                        shortlisted={a.brand_status === "shortlisted"}
                        disabled={busy}
                        onClick={() => onShortlist(a)}
                      />
                    )}
                    {canDecide && !decided && (
                      <>
                        <Button
                          variant="outline"
                          size="dash"
                          disabled={busy}
                          onClick={() => onResult(a, "declined")}
                        >
                          <CloseCircleIcon aria-hidden="true" className="size-[18px]" />
                          {t("applications.action.decline")}
                        </Button>
                        {/* Filled green: the good outcome, and never mistaken for the coral main action or a reject. */}
                        <Button
                          variant="outline"
                          size="dash"
                          className="border-transparent bg-mint-ink text-white hover:bg-mint-ink/90 hover:text-white"
                          disabled={busy}
                          onClick={() => onResult(a, "accepted")}
                        >
                          <CheckCircleIcon aria-hidden="true" className="size-[18px]" />
                          {t("applications.action.accept")}
                        </Button>
                      </>
                    )}
                  </div>
                </div>
                {a.brand_note && (
                  <p className="m-0 flex max-w-[640px] items-start gap-1.5 font-medium">
                    <NotesBoldIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-sky-ink" />
                    <span className="sr-only">{t("applications.note")}: </span>
                    <span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere] whitespace-pre-line">
                      {a.brand_note}
                    </span>
                  </p>
                )}
                <ul className="m-0 flex list-none flex-wrap gap-x-6 gap-y-1 p-0">
                  {stats.map((s) => (
                    <li key={s.key} className="flex items-baseline gap-1.5">
                      <span className="font-semibold tabular-nums">{s.value}</span>
                      <span className="text-[13px] text-muted-foreground">{s.label}</span>
                    </li>
                  ))}
                </ul>
                {chips.length > 0 && (
                  <ul
                    aria-label={t("applications.categories")}
                    className="m-0 flex list-none flex-wrap gap-1.5 p-0"
                  >
                    {chips.map((x) => (
                      <li
                        key={x.key}
                        title={x.match ? t("applications.matchesListing") : undefined}
                        className={cn(
                          "inline-flex h-6 items-center gap-1 rounded-full px-2.5 text-xs font-medium whitespace-nowrap",
                          x.match ? "bg-mint text-mint-ink" : "bg-secondary text-secondary-foreground",
                        )}
                      >
                        {x.match && <CheckIcon aria-hidden="true" className="-ml-0.5 size-3.5 shrink-0" />}
                        {label("categories", x.key)}
                        {x.match && <span className="sr-only">. {t("applications.matchesListing")}</span>}
                      </li>
                    ))}
                  </ul>
                )}
                <span className="flex min-w-0 items-center gap-1.5 text-[13px] text-muted-foreground">
                  <DocumentTextIcon aria-hidden="true" className="size-4 shrink-0" />
                  <span className="truncate">{a.campaign.title ?? tm("untitled")}</span>
                  <span className="shrink-0 whitespace-nowrap tabular-nums">
                    · {formatDate(a.created_at, lang)}
                  </span>
                </span>
              </div>
            </article>
          </li>
        );
      })}
    </ul>
  );
}

/**
 * The creator shared their video: a quiet mark beside the status, so a brand with several accepted
 * creators sees who delivered. A red dot while nobody on the team has opened it, like an unseen row.
 */
export function VideoMark({ seen }: { seen: boolean }) {
  const { t } = useT();
  const label = seen ? t("applications.video.sent") : t("applications.video.unseen");
  return (
    <span
      role="img"
      aria-label={label}
      title={label}
      className="relative inline-flex shrink-0 items-center text-muted-foreground"
    >
      <VideoFramePlayVerticalIcon aria-hidden="true" className="size-4" />
      {!seen && (
        <span
          aria-hidden="true"
          className="absolute -top-0.5 -right-0.5 size-1.5 rounded-full bg-destructive ring-1 ring-card"
        />
      )}
    </span>
  );
}
