"use client";

import {
  Add01Icon,
  Archive02Icon,
  ArchiveRestoreIcon,
  ArrowDown01Icon,
  Cancel01Icon,
  Clock01Icon,
  Copy01Icon,
  MoreHorizontalIcon,
  PauseIcon,
  PencilEdit02Icon,
  PlayIcon,
  SentIcon,
  Share08Icon,
  UserMultiple02Icon,
  Megaphone01Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { LoadingState } from "@/components/shared/loading-state";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuSeparator,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { localToday } from "../form";
import {
  type CampaignStatusValue,
  type MyCampaign,
  useArchiveCampaign,
  useDuplicateCampaign,
  useMyCampaigns,
  useSetCampaignStatus,
} from "../hooks";
import { useShareListing } from "../share";
import { daysLeft, LISTING_CORNERS, ListingCard, ListingCardSkeleton } from "./listing-card";

const STATUS_BADGE: Record<CampaignStatusValue, "secondary" | "sun" | "mint" | "sky" | "rose"> = {
  draft: "secondary",
  pending_review: "sun",
  published: "mint",
  paused: "sky",
  closed: "secondary",
  rejected: "rose",
};

/** Live and in-progress listings first, finished ones last; newest first inside each group. */
const ORDER: Record<CampaignStatusValue, number> = {
  published: 0,
  pending_review: 1,
  paused: 2,
  draft: 3,
  rejected: 4,
  closed: 5,
};

/** The brand's own listings on /brand: one row each, status, applicants and actions. */
export function MyListings() {
  const t = useTranslations("campaign.mine");
  const tc = useTranslations("common");
  const { data, isPending, isError } = useMyCampaigns();
  const [showArchived, setShowArchived] = useState(false);

  const sorted = [...(data ?? [])].sort(
    (a, b) => ORDER[a.status] - ORDER[b.status] || b.created_at.localeCompare(a.created_at),
  );
  const list = sorted.filter((c) => !c.archived_at);
  // Archived: most recently archived first.
  const archived = sorted
    .filter((c) => c.archived_at)
    .sort((a, b) => (b.archived_at ?? "").localeCompare(a.archived_at ?? ""));

  return (
    <section aria-labelledby="listings-title" className="grid gap-4">
      <div className="flex items-center gap-3">
        <h2 id="listings-title" className="text-xl font-semibold tracking-[-0.02em]">
          {t("title")}
          {list.length > 0 && <span className="ml-2 text-muted-foreground tabular-nums">{list.length}</span>}
        </h2>
        {list.length > 0 && (
          // The header's "Post a listing" is hidden on phones; this is its place there.
          <Button
            size="sm"
            className="ml-auto sm:hidden"
            nativeButton={false}
            render={<Link href="/brand/campaigns/new" />}
          >
            <HugeiconsIcon icon={Add01Icon} strokeWidth={2} data-icon="inline-start" />
            {t("new")}
          </Button>
        )}
      </div>

      {isPending ? (
        <LoadingState>
          <ListingsSkeleton />
        </LoadingState>
      ) : isError ? (
        <p role="alert" className="text-sm text-destructive">
          {tc("loadFailed")}
        </p>
      ) : (
        <>
          {list.length === 0 ? (
            <EmptyListings />
          ) : (
            <ul className={GRID}>
              {list.map((c) => (
                <ListingTile key={c.id} campaign={c} />
              ))}
            </ul>
          )}
          {archived.length > 0 && (
            <div className="grid gap-4">
              <Button
                variant="ghost"
                className="justify-self-start text-muted-foreground"
                aria-expanded={showArchived}
                aria-controls="archived-listings"
                onClick={() => setShowArchived((v) => !v)}
              >
                <HugeiconsIcon icon={Archive02Icon} strokeWidth={2} data-icon="inline-start" />
                {t("archived")}
                <span className="tabular-nums">{archived.length}</span>
                <HugeiconsIcon
                  icon={ArrowDown01Icon}
                  strokeWidth={2}
                  data-icon="inline-end"
                  className={cn("[transition:rotate_200ms_var(--ease-out)]", showArchived && "rotate-180")}
                />
              </Button>
              {showArchived && (
                <ul id="archived-listings" className={GRID}>
                  {archived.map((c) => (
                    <ListingTile key={c.id} campaign={c} />
                  ))}
                </ul>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}

function EmptyListings() {
  const t = useTranslations("brand.dashboard");
  return (
    <div className="flex flex-col items-center rounded-3xl bg-card px-6 py-14 text-center shadow-(--shadow-soft)">
      <span className="flex size-12 items-center justify-center rounded-full bg-muted text-muted-foreground">
        <HugeiconsIcon icon={Megaphone01Icon} strokeWidth={2} className="size-6" />
      </span>
      <p className="mt-4 text-lg font-semibold tracking-[-0.02em]">{t("emptyTitle")}</p>
      <p className="mt-1 max-w-sm text-pretty text-muted-foreground">{t("emptyBody")}</p>
      <Button size="lg" className="mt-6" nativeButton={false} render={<Link href="/brand/campaigns/new" />}>
        <HugeiconsIcon icon={Add01Icon} strokeWidth={2} data-icon="inline-start" />
        {t("newListing")}
      </Button>
    </div>
  );
}

/** Tile grid placeholder (wrap in LoadingState), shared with the brand home skeleton. */
export function ListingsSkeleton({ count = 3 }: { count?: number }) {
  return (
    <div className={GRID}>
      {Array.from({ length: count }, (_, i) => (
        <ListingCardSkeleton key={i} />
      ))}
    </div>
  );
}

/** One column on phones, two on tablets, three on desktop. */
const GRID = "grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3";

/**
 * One of the brand's listings: the same card creators see on the board (founders, 2026-12-04),
 * with the status and time left where the brand row is (it's all their brand) and the applicants
 * where the days-left pill is. The whole card opens the listing page; actions are in the "⋯" menu.
 */
function ListingTile({ campaign: c }: { campaign: MyCampaign }) {
  const t = useTranslations("campaign.mine");
  const tc = useTranslations("campaign.card");
  const applicants = c.applications[0]?.count ?? 0;
  const live = c.status === "published" || c.status === "paused";
  const expired = !!c.deadline && c.deadline < localToday() && live;
  const left = live && c.deadline && !expired ? daysLeft(c.deadline) : null;
  // The tile opens the listing page (the public link; the owner sees a preview until it's live).
  const href = `/campaigns/${c.slug ?? c.id}`;

  return (
    <li className={cn("group/card relative min-w-0", LISTING_CORNERS)}>
      <ListingCard
        className="h-full [transition:scale_160ms_var(--ease-out),box-shadow_200ms_ease] group-has-[a:active]/card:scale-[0.98] [@media(hover:hover)_and_(pointer:fine)]:group-has-[a:hover]/card:shadow-(--shadow-float)"
        data={{
          ...c,
          title: c.title ?? "",
          brand: { name: "", logo_url: null },
          category: null,
          min_followers: 0,
          deadline: null,
        }}
        header={
          <div className="flex min-h-9 items-center gap-2 pr-10">
            <Badge variant={STATUS_BADGE[c.status]}>
              {c.status === "pending_review" && <HugeiconsIcon icon={Clock01Icon} strokeWidth={2} />}
              {t(`status.${c.status}`)}
            </Badge>
            {expired ? (
              <span className="truncate text-sm text-destructive">{t("expired")}</span>
            ) : (
              left !== null &&
              left >= 0 && (
                <span className="truncate text-sm text-muted-foreground tabular-nums">
                  {tc("daysLeft", { count: left })}
                </span>
              )
            )}
          </div>
        }
        aside={<Applicants count={applicants} people={c.recent_applicants} />}
      />
      <Link
        href={href}
        aria-label={c.title ?? t("untitled")}
        className={cn(
          "absolute inset-0 outline-none focus-visible:ring-4 focus-visible:ring-ring/25",
          LISTING_CORNERS,
        )}
      />
      <div className="absolute top-7 right-7 z-10">
        <ListingMenu campaign={c} />
      </div>
    </li>
  );
}

/** Overlapping avatars of the newest applicants (one initial each) and the total count. */
function Applicants({ count, people }: { count: number; people: MyCampaign["recent_applicants"] }) {
  const t = useTranslations("campaign.mine");
  const names = (people ?? []).flatMap((p) => (p.creator ? [p.creator] : []));
  return (
    <span
      className={cn(
        "flex h-9 shrink-0 items-center gap-2 rounded-full bg-card pr-3.5 text-sm whitespace-nowrap text-muted-foreground shadow-(--shadow-soft)",
        names.length > 0 ? "pl-1.5" : "pl-3.5",
      )}
    >
      {names.length > 0 && (
        <span className="flex -space-x-2" aria-hidden>
          {names.map((p, i) => (
            <NamedAvatar
              key={`${p.display_name}-${i}`}
              name={p.display_name}
              src={p.avatar_url}
              size="sm"
              single
              className="ring-2 ring-card"
            />
          ))}
        </span>
      )}
      <span className="tabular-nums">
        <span className={cn("font-semibold", count > 0 && "text-foreground")}>{count}</span>{" "}
        {t("applicants", { count })}
      </span>
    </span>
  );
}

/** "⋯" per tile. Only the actions that make sense for the current status. */
function ListingMenu({ campaign: c }: { campaign: MyCampaign }) {
  const t = useTranslations("campaign.mine");
  const te = useTranslations();
  const tl = useTranslations("listing");
  const router = useRouter();
  const setStatus = useSetCampaignStatus();
  const duplicate = useDuplicateCampaign();
  const archive = useArchiveCampaign();
  const [confirmClose, setConfirmClose] = useState(false);
  const share = useShareListing();

  const onError = (e: unknown) => {
    const key = e instanceof ApiClientError ? e.message : "errors.unknown";
    toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
  };
  const change = (status: "published" | "paused" | "closed") =>
    setStatus.mutate(
      { id: c.id, status },
      {
        onSuccess: (res) =>
          toast.success(
            t(
              status === "published"
                ? res.status === "published"
                  ? "toast.published"
                  : "toast.sentForReview"
                : `toast.${status}`,
            ),
          ),
        onError,
      },
    );

  const setArchived = (archived: boolean) =>
    archive.mutate(
      { id: c.id, archived },
      { onSuccess: () => toast.success(t(archived ? "toast.archived" : "toast.restored")), onError },
    );

  // An archived listing is put away: it can only be restored, duplicated or have its applicants seen.
  const isArchived = !!c.archived_at;
  const canEdit = c.status !== "closed" && !isArchived;
  const canSeeApplicants = c.status === "published" || c.status === "paused" || c.status === "closed";
  const canPublish = (c.status === "draft" || c.status === "rejected") && !isArchived;
  const canResume = c.status === "paused";
  const canPause = c.status === "published";
  const canClose = c.status === "published" || c.status === "paused";
  // Live listings are closed first, so nothing leaves the board without the brand saying so.
  const canArchive =
    (c.status === "draft" || c.status === "rejected" || c.status === "closed") && !isArchived;

  return (
    <>
      <DropdownMenu>
        <DropdownMenuTrigger
          aria-label={t("actions")}
          className="relative z-10 -mt-1 -mr-1 flex size-9 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none [transition:scale_160ms_var(--ease-out),background-color_150ms_ease] hover:bg-muted hover:text-foreground focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.97] aria-expanded:bg-muted"
        >
          <HugeiconsIcon icon={MoreHorizontalIcon} strokeWidth={2} className="size-5" />
        </DropdownMenuTrigger>
        <DropdownMenuContent align="end" sideOffset={6} className="w-60 p-1.5">
          {canPublish && (
            <DropdownMenuItem disabled={setStatus.isPending} onClick={() => change("published")}>
              <HugeiconsIcon icon={SentIcon} strokeWidth={2} />
              {t("publish")}
            </DropdownMenuItem>
          )}
          {canResume && (
            <DropdownMenuItem disabled={setStatus.isPending} onClick={() => change("published")}>
              <HugeiconsIcon icon={PlayIcon} strokeWidth={2} />
              {t("resume")}
            </DropdownMenuItem>
          )}
          {canPause && (
            <DropdownMenuItem disabled={setStatus.isPending} onClick={() => change("paused")}>
              <HugeiconsIcon icon={PauseIcon} strokeWidth={2} />
              {t("pause")}
            </DropdownMenuItem>
          )}
          {c.status === "published" && (
            <DropdownMenuItem onClick={() => share(c)}>
              <HugeiconsIcon icon={Share08Icon} strokeWidth={2} />
              {tl("share")}
            </DropdownMenuItem>
          )}
          {canSeeApplicants && (
            <DropdownMenuItem onClick={() => router.push(`/brand/campaigns/${c.id}/applicants`)}>
              <HugeiconsIcon icon={UserMultiple02Icon} strokeWidth={2} />
              {t("applicantsLink")}
            </DropdownMenuItem>
          )}
          {canEdit && (
            <DropdownMenuItem onClick={() => router.push(`/brand/campaigns/${c.id}/edit`)}>
              <HugeiconsIcon icon={PencilEdit02Icon} strokeWidth={2} />
              {t("edit")}
            </DropdownMenuItem>
          )}
          <DropdownMenuItem
            disabled={duplicate.isPending}
            onClick={() =>
              duplicate.mutate(c.id, { onSuccess: () => toast.success(t("toast.duplicated")), onError })
            }
          >
            <HugeiconsIcon icon={Copy01Icon} strokeWidth={2} />
            {t("duplicate")}
          </DropdownMenuItem>
          {canArchive && (
            <DropdownMenuItem disabled={archive.isPending} onClick={() => setArchived(true)}>
              <HugeiconsIcon icon={Archive02Icon} strokeWidth={2} />
              {t("archive")}
            </DropdownMenuItem>
          )}
          {isArchived && (
            <DropdownMenuItem disabled={archive.isPending} onClick={() => setArchived(false)}>
              <HugeiconsIcon icon={ArchiveRestoreIcon} strokeWidth={2} />
              {t("restore")}
            </DropdownMenuItem>
          )}
          {canClose && (
            <>
              <DropdownMenuSeparator />
              <DropdownMenuItem variant="destructive" onClick={() => setConfirmClose(true)}>
                <HugeiconsIcon icon={Cancel01Icon} strokeWidth={2} />
                {t("close")}
              </DropdownMenuItem>
            </>
          )}
        </DropdownMenuContent>
      </DropdownMenu>

      <Dialog open={confirmClose} onOpenChange={setConfirmClose}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>{t("closeTitle")}</DialogTitle>
            <DialogDescription>{t("closeBody")}</DialogDescription>
          </DialogHeader>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setConfirmClose(false)}>
              {t("cancel")}
            </Button>
            <Button
              variant="destructive"
              disabled={setStatus.isPending}
              onClick={() => {
                change("closed");
                setConfirmClose(false);
              }}
            >
              {t("closeConfirm")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </>
  );
}
