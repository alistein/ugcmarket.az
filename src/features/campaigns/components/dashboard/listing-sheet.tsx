"use client";

import { CalendarIcon } from "@solar-icons/react/linear/calendar";
import { CopyIcon } from "@solar-icons/react/linear/copy";
import { DangerCircleIcon } from "@solar-icons/react/linear/danger-circle";
import { MapPointIcon } from "@solar-icons/react/linear/map-point";
import { SquareArrowRightUpIcon } from "@solar-icons/react/linear/square-arrow-right-up";
import { TagIcon } from "@solar-icons/react/linear/tag";
import { UserCheckIcon } from "@solar-icons/react/linear/user-check";
import { UsersGroupRoundedIcon } from "@solar-icons/react/linear/users-group-rounded";
import { WalletIcon } from "@solar-icons/react/linear/wallet";
import { useLocale, useTranslations } from "next-intl";
import { type ReactNode, useLayoutEffect, useRef, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/dashboard/avatar";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import {
  DetailSheet,
  type SheetMenuAction,
  SheetSection,
  SheetStat,
} from "@/components/dashboard/detail-sheet";
import { formatDate, formatDateTime, formatMoney, formatNumber } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { SheetBody } from "@/components/dashboard/sheet-parts";
import { UnderlineTabs } from "@/components/dashboard/underline-tabs";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { ApplicantVideo, VideoStatsNote } from "@/features/applications/components/dashboard/applicant-video";
import { isUnchosen } from "@/features/applications/components/dashboard/application-lib";
import { HiddenApplicant } from "@/features/applications/components/dashboard/hidden-applicant";
import {
  applicationKeys,
  type BrandApplication,
  useBrandApplications,
  useCanDecide,
} from "@/features/applications/hooks";
import { useSeePosts } from "@/features/posts/hooks";
import { useQueryClient } from "@tanstack/react-query";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import {
  campaignKeys,
  type MyCampaign,
  useArchiveCampaign,
  useDuplicateCampaign,
  useOwnCampaign,
  useSetCampaignStatus,
} from "../../hooks";
import { applicationsOf, deadlineLeft, rowStatus } from "./listing-lib";
import { DeadlineText, ListingStatusPill, usePayLabel } from "./listing-bits";

export type ListingTab = "overview" | "applications" | "videos";

/**
 * One listing in the dashboard: status and actions, the listing as creators read it, the newest
 * applications, the videos the accepted creators shared. The row comes from the list the table already has; the full text is loaded on open.
 */
export function ListingSheet({
  id,
  listing: c,
  loading,
  tab,
  onTabChange,
  onClose,
}: {
  id: string | undefined;
  /** The row from the list; undefined while the list loads or when the id is not the brand's. */
  listing: MyCampaign | undefined;
  loading: boolean;
  tab: ListingTab;
  onTabChange: (tab: ListingTab) => void;
  onClose: () => void;
}) {
  const { t } = useT();
  const tm = useTranslations("campaign.mine");
  const te = useTranslations();
  const locale = useLocale();
  const router = useRouter();
  const setStatus = useSetCampaignStatus();
  const duplicate = useDuplicateCampaign();
  const archive = useArchiveCampaign();
  // What the open dialog asks about. Fixed when it opens: the listing changes under it while it saves.
  const [confirm, setConfirm] = useState({ open: false, rest: false, count: 0 });
  const qc = useQueryClient();
  // The inbox has the videos (their count is on the tab) and who a close would decline.
  const inbox = useBrandApplications(!!id);
  const videos = inbox.data?.filter((a) => a.campaign.id === c?.id && a.posts?.length > 0).length;
  // A brand that is not approved declines nobody: closing leaves its applications as they are.
  const canDecide = useCanDecide();
  const unchosen = canDecide
    ? (inbox.data ?? []).filter((a) => a.campaign.id === c?.id && isUnchosen(a)).length
    : 0;

  const onError = (e: unknown) => {
    const key = e instanceof ApiClientError ? e.message : "errors.unknown";
    toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
  };
  const closed = c?.status === "closed";
  const change = (status: "published" | "closed") =>
    c &&
    setStatus
      .mutateAsync({ id: c.id, status })
      .then((res) => {
        toast.success(
          tm(
            status === "published"
              ? res.status === "published"
                ? "toast.published"
                : "toast.sentForReview"
              : closed
                ? "toast.declinedRest"
                : "toast.closed",
          ),
        );
      })
      .catch((e: unknown) => {
        onError(e);
        if (status !== "closed") return;
        // The listing may be closed with some creators not told yet: show how it stands, and keep the dialog
        // open, so the same button finishes it.
        void qc.invalidateQueries({ queryKey: campaignKeys.all });
        throw e;
      })
      .finally(() => {
        // Closing declines the applications nobody chose: the inbox and this listing's list change too.
        if (status === "closed") void qc.invalidateQueries({ queryKey: applicationKeys.all });
      });

  const isArchived = !!c?.archived_at;
  const busy = setStatus.isPending || archive.isPending;
  const canEdit = !!c && c.status !== "closed" && !isArchived;
  const canPublish = !!c && (c.status === "draft" || c.status === "rejected") && !isArchived;
  const canClose = !!c && (c.status === "published" || c.status === "paused");
  // Closed, but some creators have no answer: closing failed halfway, or the brand was not approved then.
  const canDeclineRest = closed && !isArchived && unchosen > 0;
  const canArchive = !!c && ["draft", "rejected", "closed"].includes(c.status) && !isArchived;
  const path = c ? `/campaigns/${c.slug ?? c.id}` : "";

  const moreActions: SheetMenuAction[] = c
    ? [
        {
          label: tm("duplicate"),
          disabled: duplicate.isPending,
          onClick: () =>
            duplicate.mutate(c.id, { onSuccess: () => toast.success(tm("toast.duplicated")), onError }),
        },
        ...(canArchive || isArchived
          ? [
              {
                label: tm(isArchived ? "restore" : "archive"),
                disabled: archive.isPending,
                onClick: () =>
                  archive.mutate(
                    { id: c.id, archived: !isArchived },
                    {
                      onSuccess: () => toast.success(tm(isArchived ? "toast.restored" : "toast.archived")),
                      onError,
                    },
                  ),
              },
            ]
          : []),
        ...(canClose
          ? [
              {
                label: tm("close"),
                hint: canDecide ? tm("closeHint") : undefined,
                destructive: true,
                onClick: () => setConfirm({ open: true, rest: false, count: 0 }),
              },
            ]
          : []),
        ...(canDeclineRest
          ? [
              {
                label: tm("declineRest"),
                destructive: true,
                onClick: () => setConfirm({ open: true, rest: true, count: unchosen }),
              },
            ]
          : []),
      ]
    : [];

  const iconButton =
    "inline-flex size-9 shrink-0 press items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground max-md:size-11";
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/${locale}${path}`);
      toast.success(t("listings.linkCopied"));
    } catch {
      toast.error(te("errors.unknown"));
    }
  };

  return (
    <>
      <DetailSheet
        open={!!id}
        onClose={onClose}
        loading={loading}
        title={c ? <span className="content-in">{c.title ?? tm("untitled")}</span> : loading ? null : "–"}
        meta={
          c && (
            <span className="inline-flex content-in items-center gap-2">
              <ListingStatusPill status={rowStatus(c)} />
            </span>
          )
        }
        headerEnd={
          c && (
            <>
              {c.status === "published" && (
                <button
                  type="button"
                  aria-label={t("listings.copyLink")}
                  title={t("listings.copyLink")}
                  onClick={copyLink}
                  className={iconButton}
                >
                  <CopyIcon className="size-[18px]" />
                </button>
              )}
              <Link
                href={path}
                target="_blank"
                aria-label={t("listings.openPublic")}
                title={t("listings.openPublic")}
                className={iconButton}
              >
                <SquareArrowRightUpIcon className="size-[18px]" />
              </Link>
            </>
          )
        }
        moreActions={moreActions}
        actions={
          c && (canEdit || canPublish || c.status === "paused") ? (
            <>
              {canEdit && (
                <Button
                  variant="outline"
                  size="dash"
                  onClick={() => router.push(`/brand/campaigns/${c.id}/edit`)}
                >
                  {tm("edit")}
                </Button>
              )}
              {canPublish && (
                <Button size="dash" disabled={busy} onClick={() => change("published")}>
                  {tm("publish")}
                </Button>
              )}
              {c.status === "paused" && !isArchived && (
                <Button size="dash" disabled={busy} onClick={() => change("published")}>
                  {tm("resume")}
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {c && (
          // Keyed by the listing: moving to another row starts the body (and its fade) afresh.
          <SheetBody key={c.id}>
            {c.status === "rejected" && c.review_reason && (
              <p role="status" className="m-0 flex items-start gap-2 text-destructive">
                <DangerCircleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0 [overflow-wrap:anywhere] whitespace-pre-line">
                  {c.review_reason}
                </span>
              </p>
            )}

            <div className="grid grid-cols-3 gap-3">
              <SheetStat value={formatNumber(applicationsOf(c))} label={t("listings.col.applications")} />
              <SheetStat value={formatNumber(c.new_applications)} label={t("listings.newApplications")} />
              <SheetStat value={formatNumber(c.views)} label={t("listings.col.views")} />
            </div>

            <UnderlineTabs
              label={c.title ?? tm("untitled")}
              value={tab}
              onChange={onTabChange}
              items={[
                { value: "overview", label: t("listings.tab.overview") },
                {
                  value: "applications",
                  label: t("listings.tab.applications"),
                  count: formatNumber(applicationsOf(c)),
                },
                {
                  value: "videos",
                  label: t("listings.tab.videos"),
                  count: videos === undefined ? undefined : formatNumber(videos),
                },
              ]}
            />

            {tab === "overview" && <Overview listing={c} />}
            {tab === "applications" && <Applications listing={c} />}
            {tab === "videos" && <Videos listing={c} />}
          </SheetBody>
        )}
      </DetailSheet>

      <ConfirmDialog
        open={confirm.open}
        onOpenChange={(open) => setConfirm((d) => ({ ...d, open }))}
        title={tm(confirm.rest ? "declineRestTitle" : "closeTitle")}
        confirmLabel={tm(confirm.rest ? "declineRestConfirm" : "closeConfirm")}
        destructive
        onConfirm={() => change("closed")}
      >
        <p className="m-0 text-muted-foreground">
          {confirm.rest
            ? tm("declineRestBody", { count: confirm.count })
            : unchosen > 0
              ? tm("closeBodyDecline", { count: unchosen })
              : tm("closeBody")}
        </p>
      </ConfirmDialog>
    </>
  );
}

/** The listing as creators read it. The list row has the facts; the full texts load here. */
function Overview({ listing: c }: { listing: MyCampaign }) {
  const { t, lang } = useT();
  const tl = useTranslations("listing");
  const tt = useTranslations("taxonomy");
  const payLabel = usePayLabel();
  const own = useOwnCampaign(c.id);
  const full = own.data;
  const label = (group: "categories" | "cities" | "formats", v: string) =>
    tt.has(`${group}.${v}` as never) ? tt(`${group}.${v}` as never) : v;

  return (
    <>
      <div className="flex flex-col gap-2.5">
        <InfoLine icon={<WalletIcon />} label={t("listings.col.pay")}>
          <span className="tabular-nums">{payLabel(c)}</span>
        </InfoLine>
        {c.deadline && (
          <InfoLine icon={<CalendarIcon />} label={tl("deadline")}>
            <span className="tabular-nums">{formatDate(c.deadline, lang)}</span>
            {deadlineLeft(c) !== null && (
              <>
                {" · "}
                <DeadlineText listing={c} />
              </>
            )}
          </InfoLine>
        )}
        <InfoLine icon={<MapPointIcon />} label={tl("city")}>
          {c.city ? label("cities", c.city) : tl("anyCity")}
        </InfoLine>
        {c.category && (
          <InfoLine icon={<TagIcon />} label={t("listings.filter.category")}>
            {label("categories", c.category)}
          </InfoLine>
        )}
        {full && (
          <>
            <InfoLine icon={<UsersGroupRoundedIcon />} label={tl("creatorsNeeded")}>
              <span className="tabular-nums">{formatNumber(full.creators_needed)}</span>
            </InfoLine>
            <InfoLine icon={<UserCheckIcon />} label={tl("minFollowers")}>
              <span className="tabular-nums">
                {full.min_followers > 0 ? `${formatNumber(full.min_followers)}+` : tl("anyone")}
              </span>
            </InfoLine>
          </>
        )}
      </div>

      {c.deliverables.length > 0 && (
        <SheetSection title={t("listings.formats")}>
          <div className="flex flex-wrap gap-1.5">
            {c.deliverables.map((d) => (
              <span
                key={d.format}
                className="inline-flex h-6 items-center rounded-full bg-secondary px-2.5 text-xs font-medium whitespace-nowrap text-secondary-foreground tabular-nums"
              >
                {d.count > 1 ? `${d.count} × ` : ""}
                {label("formats", d.format)}
              </span>
            ))}
          </div>
        </SheetSection>
      )}

      {own.isPending ? (
        <div className="flex flex-col gap-3" aria-hidden="true">
          <Skeleton className="h-4 w-full rounded-full" />
          <Skeleton className="h-4 w-5/6 rounded-full" />
          <Skeleton className="h-4 w-2/3 rounded-full" />
        </div>
      ) : (
        full && (
          <div className="flex content-in flex-col gap-[22px]">
            <TextBlock title={tl("description")} text={full.description} clamp />
            <TextBlock title={t("listings.payDetails")} text={full.compensation_details} />
            <TextBlock title={tl("requirements")} text={full.requirements} />
            <TextBlock title={t("listings.usageRights")} text={full.usage_rights} />
          </div>
        )
      )}

      <SheetSection title={t("listings.dates")} className="gap-1.5">
        <DateLine label={t("listings.col.created")} value={c.created_at} />
        <DateLine label={t("listings.published")} value={c.published_at} />
        <DateLine label={t("listings.archivedAt")} value={c.archived_at} />
      </SheetSection>
    </>
  );
}

/** The five newest applications of the listing; each opens in the inbox, as does the link to all of them. */
function Applications({ listing: c }: { listing: MyCampaign }) {
  const { t, lang } = useT();
  const inbox = useBrandApplications();
  const takesBids = c.compensation_type === "bid";
  if (inbox.isPending)
    return (
      <div className="flex flex-col gap-3" aria-hidden="true">
        <Skeleton className="h-9 w-full rounded-full" />
        <Skeleton className="h-9 w-full rounded-full" />
        <Skeleton className="h-9 w-2/3 rounded-full" />
      </div>
    );
  if (inbox.isError)
    return (
      <p role="alert" className="m-0 text-destructive">
        {t("common.loadFailed")}
      </p>
    );
  const list = inbox.data
    .filter((a) => a.campaign.id === c.id)
    // Once the listing is over only the accepted creators open: they come first, the rest are blurred rows.
    .sort((x, y) => Number(!!x.hidden) - Number(!!y.hidden) || y.created_at.localeCompare(x.created_at));
  if (list.length === 0) return <p className="m-0 text-muted-foreground">{t("listings.noApplications")}</p>;
  return (
    <div className="flex content-in flex-col">
      {list.slice(0, 5).map((a) =>
        a.hidden ? (
          <HiddenApplicant
            key={a.id}
            application={a}
            reason={a.hidden}
            className="border-t border-border/70 py-3 first:border-t-0"
          />
        ) : (
          <Link
            key={a.id}
            href={`/brand/applications?campaign=${c.id}&open=${a.id}`}
            className="-mx-2 flex min-h-11 items-center gap-2.5 rounded-xl px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted"
          >
            <Avatar name={a.creator?.display_name || "?"} size={32} src={a.creator?.avatar_url} />
            <span className="flex min-w-0 flex-1 flex-col leading-[1.3]">
              <span className={cn("truncate", a.brand_seen_at ? "font-medium" : "font-semibold")}>
                {a.creator?.display_name || "–"}
              </span>
              <span className="truncate text-[13px] text-muted-foreground tabular-nums">
                {[a.creator?.handle && `@${a.creator.handle}`, formatDate(a.created_at, lang)]
                  .filter(Boolean)
                  .join(" · ")}
              </span>
            </span>
            {takesBids && a.bid_amount !== null && (
              <span className="font-medium whitespace-nowrap tabular-nums">{formatMoney(a.bid_amount)}</span>
            )}
          </Link>
        ),
      )}
      <Link
        href={`/brand/applications?campaign=${c.id}`}
        className="mt-2 inline-flex items-center self-start font-medium hover:underline max-md:min-h-11"
      >
        {t("listings.allApplications", { n: list.length })}
      </Link>
    </div>
  );
}

/**
 * The videos the accepted creators shared for this listing, the newest first: who, then the Reel with the
 * numbers read from Instagram (founders, 2026-12-22). The name opens the application in the inbox.
 */
function Videos({ listing: c }: { listing: MyCampaign }) {
  const { t } = useT();
  const inbox = useBrandApplications();
  const list = (inbox.data ?? [])
    .flatMap((a) => (a.campaign.id === c.id && a.posts?.[0] ? [{ a, post: a.posts[0] }] : []))
    .sort((x, y) => y.post.created_at.localeCompare(x.post.created_at));
  useSeePosts(list.map((v) => v.post));
  if (inbox.isPending)
    return (
      <div className="flex gap-4" aria-hidden="true">
        <Skeleton className="aspect-[3/4] w-[112px] rounded-[14px] max-md:w-24" />
        <div className="flex flex-1 flex-col gap-3">
          <Skeleton className="h-9 w-full rounded-full" />
          <Skeleton className="h-4 w-2/3 rounded-full" />
        </div>
      </div>
    );
  if (inbox.isError)
    return (
      <p role="alert" className="m-0 text-destructive">
        {t("common.loadFailed")}
      </p>
    );
  if (list.length === 0) return <p className="m-0 text-muted-foreground">{t("listings.noVideos")}</p>;
  return (
    <div className="flex content-in flex-col gap-5">
      <VideoStatsNote />
      <ul className="m-0 flex list-none flex-col gap-5 p-0">
        {list.map(({ a, post }) => (
          <li key={post.id} className="flex flex-col gap-3 border-border not-first:border-t not-first:pt-5">
            <VideoAuthor application={a} listingId={c.id} />
            <ApplicantVideo post={post} />
          </li>
        ))}
      </ul>
    </div>
  );
}

function VideoAuthor({ application: a, listingId }: { application: BrandApplication; listingId: string }) {
  return (
    <Link
      href={`/brand/applications?campaign=${listingId}&open=${a.id}`}
      className="-mx-2 flex min-h-11 items-center gap-2.5 rounded-xl px-2 py-1 outline-none focus-visible:ring-2 focus-visible:ring-ring [@media(hover:hover)_and_(pointer:fine)]:hover:bg-muted"
    >
      <Avatar name={a.creator?.display_name || "?"} size={32} src={a.creator?.avatar_url} />
      <span className="flex min-w-0 flex-1 flex-col leading-[1.3]">
        <span className="truncate font-medium">{a.creator?.display_name || "–"}</span>
        {a.creator?.handle && (
          <span className="truncate text-[13px] text-muted-foreground">@{a.creator.handle}</span>
        )}
      </span>
    </Link>
  );
}

/** A titled free text from the listing. `clamp`: six lines and a "more" button when it is cut. */
function TextBlock({ title, text, clamp = false }: { title: string; text: string | null; clamp?: boolean }) {
  const tc = useTranslations("common");
  const ref = useRef<HTMLParagraphElement>(null);
  const [open, setOpen] = useState(false);
  const [cut, setCut] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (clamp && el && !open) setCut(el.scrollHeight > el.clientHeight + 1);
  }, [clamp, open, text]);
  if (!text?.trim()) return null;
  return (
    <SheetSection title={title}>
      <p
        ref={ref}
        className={cn(
          "m-0 leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line",
          clamp && !open && "line-clamp-6",
        )}
      >
        {text}
      </p>
      {clamp && (cut || open) && (
        <button
          type="button"
          aria-expanded={open}
          onClick={() => setOpen((o) => !o)}
          className="self-start py-1 font-medium text-foreground hover:underline max-md:min-h-11"
        >
          {open ? tc("showLess") : tc("showMore")}
        </button>
      )}
    </SheetSection>
  );
}

function DateLine({ label, value }: { label: string; value: string | null }) {
  const { lang } = useT();
  if (!value) return null;
  return (
    <div className="flex items-center justify-between gap-3">
      <span className="text-muted-foreground">{label}</span>
      <span className="tabular-nums">{formatDateTime(value, lang)}</span>
    </div>
  );
}

function InfoLine({ icon, label, children }: { icon: ReactNode; label: string; children: ReactNode }) {
  return (
    <div className="flex items-center gap-2.5 max-md:min-h-7">
      <span aria-hidden="true" className="inline-flex shrink-0 text-muted-foreground [&_svg]:size-4">
        {icon}
      </span>
      <span className="min-w-0 [overflow-wrap:anywhere]">
        <span className="font-medium">{label}:</span> {children}
      </span>
    </div>
  );
}
