"use client";

import { AltArrowLeftIcon } from "@solar-icons/react/linear/alt-arrow-left";
import { AltArrowRightIcon } from "@solar-icons/react/linear/alt-arrow-right";
import { MapPointIcon } from "@solar-icons/react/linear/map-point";
import { SquareArrowRightUpIcon } from "@solar-icons/react/linear/square-arrow-right-up";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { Avatar } from "@/components/dashboard/avatar";
import { DetailSheet, type SheetMenuAction, SheetSection } from "@/components/dashboard/detail-sheet";
import { formatDate, formatMoney, formatNumber } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { SheetBody } from "@/components/dashboard/sheet-parts";
import { StatusPill, type StatusTone } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Link } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { useIsPhone } from "@/lib/use-is-phone";
import { type ApplicationResult, BRAND_NOTE_MAX, type BrandApplicationStatus } from "@/schemas";
import { type BrandApplication, useUpdateApplicationReview } from "../../hooks";
import { applicantNumbers, BRAND_STATUS_TONE } from "./application-lib";
import { ResultDialog, type ResultChoice } from "./result-dialog";

/**
 * One application in the inbox: who applied, their numbers and the listing, and the team's own status and
 * note. The note and the private statuses stay with the team; accepting or declining e-mails the creator
 * (spec "Application results for creators").
 */
export function ApplicantSheet({
  id,
  application: a,
  loading,
  position,
  onStep,
  onClose,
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
  const te = useTranslations();
  const tm = useTranslations("campaign.mine");
  const tt = useTranslations("taxonomy");
  const phone = useIsPhone();
  const review = useUpdateApplicationReview();
  const c = a?.creator;
  const numbers = a ? applicantNumbers(a) : null;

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
          .catch((e: unknown) => {
            onError(e);
            throw e;
          })
      : Promise.resolve();
  const label = (group: "categories" | "cities" | "shootOptions", v: string) =>
    tt.has(`${group}.${v}` as never) ? tt(`${group}.${v}` as never) : v;

  const moreActions: SheetMenuAction[] = [
    ...(a?.brand_status === "shortlisted"
      ? [{ label: t("applications.action.contacted"), onClick: () => setStatus("contacted") }]
      : []),
    ...(a && a.brand_status !== "new"
      ? [{ label: t("applications.action.backToNew"), onClick: () => setStatus("new") }]
      : []),
  ];
  const decided = a?.brand_status === "accepted" || a?.brand_status === "declined";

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
              {c?.city && (
                <span className="inline-flex min-w-0 content-in items-center gap-1 text-muted-foreground">
                  <MapPointIcon aria-hidden="true" className="size-4 shrink-0" />
                  <span className="truncate">{label("cities", c.city)}</span>
                </span>
              )}
              <StatusPill tone={BRAND_STATUS_TONE[a.brand_status]} className="content-in">
                {t(`applications.status.${a.brand_status}`)}
              </StatusPill>
            </>
          )
        }
        headerEnd={
          phone && position ? (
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
        moreActions={moreActions}
        actions={
          a && !decided ? (
            <>
              {/* The two decisions share the width on every screen, 44px tall; the "…" menu keeps its own size. */}
              <Button
                variant="outline"
                size="dash"
                className="h-11 flex-1"
                disabled={review.isPending}
                onClick={() => setDialog("declined")}
              >
                {t("applications.action.decline")}
              </Button>
              {a.brand_status === "new" ? (
                <Button
                  size="dash"
                  className="h-11 flex-1"
                  disabled={review.isPending}
                  onClick={() => setStatus("shortlisted")}
                >
                  {t("applications.action.shortlist")}
                </Button>
              ) : (
                <Button
                  size="dash"
                  className="h-11 flex-1"
                  disabled={review.isPending}
                  onClick={() => setDialog("accepted")}
                >
                  {t("applications.action.accept")}
                </Button>
              )}
            </>
          ) : undefined
        }
      >
        {a && numbers && (
          // Keyed by the application: moving to another row starts the body (and the note field) afresh.
          <SheetBody key={a.id}>
            <div className="grid grid-cols-2 gap-3 max-md:gap-2">
              <Stat label={t("applications.col.followers")} value={formatNumber(numbers.followers)} />
              <Stat label={t("applications.col.avgViews")} value={formatNumber(numbers.avg_views)} />
            </div>

            {c?.handle && (
              // Full width, white with a border: the one way into the creator, without competing with the coral decision.
              <Button
                variant="outline"
                size="dash"
                className="h-11 w-full border-border bg-white text-foreground shadow-none hover:bg-muted"
                render={<Link href={`/creator/${c.handle}`} target="_blank" />}
                nativeButton={false}
              >
                <SquareArrowRightUpIcon aria-hidden="true" className="size-4" />
                {t("applications.viewProfile")}
              </Button>
            )}

            {/* Two columns 24px apart: name over publish date on the left, pay pill over the link on the right. */}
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

            {a.message?.trim() && (
              // A card with an edge, not a filled box: filled grey reads as a field, and the team note
              // below is one.
              <section className="flex flex-col gap-1.5 rounded-[16px] bg-card px-4 py-3.5 shadow-control">
                <h3 className="m-0 text-xs font-medium tracking-normal text-muted-foreground">
                  {t("applications.message")}
                </h3>
                <p className="m-0 leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">
                  {a.message}
                </p>
              </section>
            )}

            {!!c?.categories.length && (
              <Chips
                title={t("applications.categories")}
                items={c.categories.map((v) => label("categories", v))}
                limit={5}
              />
            )}
            {!!c?.shoot_options.length && (
              <Chips
                title={t("applications.shoot")}
                items={c.shoot_options.map((v) => label("shootOptions", v))}
              />
            )}

            <div className="flex flex-col gap-2">
              <Label htmlFor="applicant-note">{t("applications.note")}</Label>
              <Textarea
                id="applicant-note"
                rows={3}
                className="min-h-24"
                placeholder={t("applications.notePh")}
                maxLength={BRAND_NOTE_MAX}
                defaultValue={a.brand_note ?? ""}
                onBlur={(e) => {
                  const next = e.target.value.trim();
                  if (next === (a.brand_note ?? "")) return;
                  review.mutate(
                    { id: a.id, brand_note: next },
                    { onSuccess: () => toast.success(t("applications.noteSaved")), onError },
                  );
                }}
              />
            </div>
          </SheetBody>
        )}
      </DetailSheet>
      <ResultDialog mode={dialog} onClose={() => setDialog(null)} onConfirm={confirmResult} />
    </>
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
      <span className="text-[28px] leading-[1.1] font-semibold tracking-[-0.025em] tabular-nums max-md:text-2xl">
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
