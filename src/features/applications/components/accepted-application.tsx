"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowUpRight01Icon,
  BubbleChatIcon,
  CheckmarkCircle02Icon,
  InformationCircleIcon,
  InstagramIcon,
  Link01Icon,
  Loading03Icon,
  ViewIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useQueryClient } from "@tanstack/react-query";
import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Field } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Sheet, SheetContent, SheetFooter, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useChat } from "@/features/chat/chat-context";
import { chatKeys } from "@/features/chat/keys";
import { FormatChips, formatAmount } from "@/features/campaigns/components/listing-card";
import { useSubmitPost } from "@/features/posts/hooks";
import { ApiClientError } from "@/lib/api-client";
import { useIsPhone } from "@/lib/use-is-phone";
import { thumb } from "@/lib/image";
import { cn } from "@/lib/utils";
import { type ApplicationPost, PostLinkInput } from "@/schemas";
import type { MyApplication } from "../hooks";

/**
 * The accepted card's own part (spec "Collaboration video"): what to do next, the brand's Instagram and
 * the one main action, adding the video's link. Once the link is there, the Reel with its numbers.
 * Clicks stay here: the card around it opens and closes on a click, the dialog included (React events
 * bubble through portals).
 */
export function AcceptedNext({ application: a }: { application: MyApplication }) {
  const t = useTranslations("myApplications");
  const tc = useTranslations("chat");
  // Accepted long before there was a chat: Instagram stays the way to talk.
  const entry = useChat();
  const chat = entry?.has(a.id) ? entry : null;
  const [editing, setEditing] = useState(false);
  const instagram = a.campaign?.brand?.instagram;

  return (
    <div className="flex cursor-auto flex-col gap-3" onClick={(e) => e.stopPropagation()}>
      {a.post ? (
        <PostView post={a.post} onChange={() => setEditing(true)} />
      ) : (
        <div className="flex flex-col gap-1">
          <p className="m-0 text-sm font-semibold text-foreground">{t("acceptedTitle")}</p>
          <p className="m-0 text-sm text-pretty text-muted-foreground">
            {chat ? tc("acceptedNext") : t("acceptedNext")}
          </p>
        </div>
      )}
      <div className="flex flex-col gap-2 sm:flex-row-reverse sm:justify-end">
        {/* The link is the main action, with chat too; talking is the white one (founders, 2026-12-22). */}
        {chat && (
          <Button variant="outline" className="w-full sm:w-auto" onClick={() => chat.open(a.id)}>
            <HugeiconsIcon icon={BubbleChatIcon} strokeWidth={2} data-icon="inline-start" />
            {tc("open")}
          </Button>
        )}
        {!a.post && (
          <Button className="w-full sm:w-auto" onClick={() => setEditing(true)}>
            <HugeiconsIcon icon={Link01Icon} strokeWidth={2} data-icon="inline-start" />
            {t("video.add")}
          </Button>
        )}
        {/* With chat its own bar has the Instagram icon, so no third button here (founders, 2026-12-22). */}
        {instagram && !chat && (
          <Button
            variant="outline"
            className="w-full max-w-full min-w-0 sm:w-auto"
            nativeButton={false}
            render={
              <a
                href={`https://www.instagram.com/${instagram}/`}
                target="_blank"
                rel="noopener noreferrer nofollow"
              />
            }
          >
            <HugeiconsIcon icon={InstagramIcon} strokeWidth={2} data-icon="inline-start" />
            {/* ph-no-capture: contacts never go into session replays. */}
            <span className="ph-no-capture truncate">{t("writeOnInstagram", { handle: instagram })}</span>
          </Button>
        )}
      </div>
      <VideoLinkDialog
        open={editing}
        onOpenChange={setEditing}
        applicationId={a.id}
        current={a.post?.url ?? ""}
      />
    </div>
  );
}

/** The Reel the creator sent: cover, link out, numbers (a dash until they are read) and two plain facts. */
function PostView({ post, onChange }: { post: ApplicationPost; onChange: () => void }) {
  const t = useTranslations("myApplications.video");
  const tp = useTranslations("creator.post");
  const locale = useLocale();
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  const numbers = [
    // Photos and carousels have no views.
    ...(post.views == null && post.likes != null ? [] : [{ key: "views" as const, value: post.views }]),
    { key: "likes" as const, value: post.likes },
    { key: "comments" as const, value: post.comments },
  ];
  const noNumbers = numbers.every((n) => n.value == null);

  return (
    <div className="flex flex-col gap-3 border-t border-border pt-3">
      <p className="m-0 text-sm font-semibold">{t("title")}</p>
      <div className="flex gap-3">
        <a
          href={post.url}
          target="_blank"
          rel="noopener noreferrer nofollow"
          aria-label={t("open")}
          className="relative flex aspect-[3/4] w-20 shrink-0 items-center justify-center overflow-hidden rounded-xl bg-muted text-muted-foreground outline-none [transition:scale_160ms_var(--ease-out)] focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.97]"
        >
          {post.thumbnail_url ? (
            // eslint-disable-next-line @next/next/no-img-element -- small cover from our own storage
            <img
              src={thumb(post.thumbnail_url, 256)}
              alt=""
              loading="lazy"
              className="absolute inset-0 size-full object-cover"
            />
          ) : (
            <HugeiconsIcon icon={InstagramIcon} strokeWidth={2} className="size-5" aria-hidden="true" />
          )}
        </a>
        <div className="flex min-w-0 flex-1 flex-col gap-2">
          <dl className="m-0 grid grid-cols-3 gap-2">
            {numbers.map((n) => (
              <div key={n.key} className="min-w-0">
                <dt className="flex items-center gap-1 text-xs text-muted-foreground">
                  <span className="truncate">{tp(n.key)}</span>
                </dt>
                <dd className="m-0 mt-0.5 font-semibold tabular-nums">
                  {n.value == null ? "–" : compact.format(n.value)}
                </dd>
              </div>
            ))}
          </dl>
          {noNumbers && <p className="m-0 text-xs text-muted-foreground">{t("statsPending")}</p>}
          <a
            href={post.url}
            target="_blank"
            rel="noopener noreferrer nofollow"
            className="inline-flex w-fit items-center gap-1 text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:underline"
          >
            {t("open")}
            <HugeiconsIcon icon={ArrowUpRight01Icon} strokeWidth={2} className="size-4" aria-hidden="true" />
          </a>
        </div>
      </div>
      {/* How fresh the numbers are (founders, 2026-12-23): weekly for now, the post has the latest. */}
      <p className="m-0 flex items-start gap-2 text-sm text-pretty text-muted-foreground">
        <HugeiconsIcon
          icon={InformationCircleIcon}
          strokeWidth={2}
          className="mt-0.5 size-4 shrink-0"
          aria-hidden="true"
        />
        {t("statsWeekly")}
      </p>
      {(post.in_portfolio || post.seen_by_brand_at) && (
        <ul className="m-0 flex list-none flex-col gap-1 p-0 text-sm text-muted-foreground">
          {post.in_portfolio && (
            <li className="flex items-start gap-2">
              <HugeiconsIcon
                icon={CheckmarkCircle02Icon}
                strokeWidth={2}
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              {t("inPortfolio")}
            </li>
          )}
          {post.seen_by_brand_at && (
            <li className="flex items-start gap-2">
              <HugeiconsIcon
                icon={ViewIcon}
                strokeWidth={2}
                className="mt-0.5 size-4 shrink-0"
                aria-hidden="true"
              />
              {t("seenByBrand")}
            </li>
          )}
        </ul>
      )}
      <Button variant="ghost" size="sm" className="-ml-3 w-fit" onClick={onChange}>
        {t("change")}
      </Button>
    </div>
  );
}

/**
 * The terms the creator was accepted on, as the listing showed them: pay (or the deal type), a gift on
 * top, the creator's own bid, the formats and the brand's requirements.
 */
export function AcceptedTerms({ application: a }: { application: MyApplication }) {
  const t = useTranslations("myApplications");
  const tc = useTranslations("campaign.card");
  const tt = useTranslations("taxonomy");
  const tl = useTranslations("listing");
  const locale = useLocale();
  const c = a.campaign;
  if (!c) return null;
  const pay =
    c.compensation_type === "money" && c.compensation_value
      ? `${formatAmount(c.compensation_value, locale)} ${c.currency}`
      : tt(`compensation.${c.compensation_type}` as never);
  const gift = c.gift_type === "product" || c.gift_type === "service" ? tc(`gift.${c.gift_type}`) : null;

  return (
    <section className="flex flex-col gap-3">
      <h3 className="m-0 text-sm font-semibold">{t("terms")}</h3>
      <dl className="m-0 grid gap-3 text-sm">
        <div>
          <dt className="text-xs text-muted-foreground">{tc("payLabel")}</dt>
          <dd className="m-0 mt-0.5">
            <span className="font-medium tabular-nums">{pay}</span>
            {gift && <span className="text-muted-foreground"> {gift}</span>}
            {a.bid_amount != null && (
              <span className="block text-muted-foreground tabular-nums">
                {tl("apply.yourBid", { amount: formatAmount(a.bid_amount, locale), currency: c.currency })}
              </span>
            )}
            {c.compensation_details && (
              <span className="block text-pretty [overflow-wrap:anywhere] whitespace-pre-line text-muted-foreground">
                {c.compensation_details}
              </span>
            )}
          </dd>
        </div>
        {c.deliverables && c.deliverables.length > 0 && (
          <div>
            <dt className="text-xs text-muted-foreground">{tc("formatsLabel")}</dt>
            <dd className="m-0 mt-1.5">
              <FormatChips deliverables={c.deliverables} compact />
            </dd>
          </div>
        )}
        {c.requirements && (
          <div>
            <dt className="text-xs text-muted-foreground">{tl("requirements")}</dt>
            <dd className="m-0 mt-0.5 text-pretty [overflow-wrap:anywhere] whitespace-pre-line">
              {c.requirements}
            </dd>
          </div>
        )}
      </dl>
    </section>
  );
}

/** API errors about the link itself: shown under the field, like the portfolio editor. */
const LINK_ERRORS = new Set([
  "portfolio_not_found",
  "portfolio_private",
  "portfolio_not_yours",
  "portfolio_share_unresolved",
]);

/**
 * One field, the Reel's link. A bottom sheet on phones, a centred modal from 768px (like the page's
 * settings). The form mounts with the popup, so it starts from the current link each time.
 */
export function VideoLinkDialog({
  open,
  onOpenChange,
  applicationId,
  current,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  applicationId: string;
  current: string;
}) {
  const t = useTranslations("myApplications.video");
  const phone = useIsPhone();
  const form = (
    <VideoLinkForm
      applicationId={applicationId}
      current={current}
      onDone={() => onOpenChange(false)}
      phone={phone}
    />
  );

  if (phone) {
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom">
          <SheetHeader className="pb-2">
            <SheetTitle className="text-lg font-semibold">{t("dialogTitle")}</SheetTitle>
          </SheetHeader>
          {form}
        </SheetContent>
      </Sheet>
    );
  }
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("dialogTitle")}</DialogTitle>
        </DialogHeader>
        {form}
      </DialogContent>
    </Dialog>
  );
}

function VideoLinkForm({
  applicationId,
  current,
  onDone,
  phone,
}: {
  applicationId: string;
  current: string;
  onDone: () => void;
  phone: boolean;
}) {
  const t = useTranslations("myApplications.video");
  const te = useTranslations();
  const submitPost = useSubmitPost();
  const qc = useQueryClient();
  const form = useForm<PostLinkInput>({
    resolver: zodResolver(PostLinkInput) as never,
    defaultValues: { application_id: applicationId, url: current },
  });

  const submit = form.handleSubmit((v) =>
    submitPost.mutate(
      { application_id: v.application_id, url: v.url },
      {
        onSuccess: () => {
          toast.success(t("added"));
          // The chat shows the video's card.
          void qc.invalidateQueries({ queryKey: chatKeys.all });
          onDone();
        },
        onError: (e) => {
          // A problem with this link stays under the field; anything else is a toast.
          if (e instanceof ApiClientError && LINK_ERRORS.has(e.code)) {
            form.setError("url", { message: e.message }, { shouldFocus: true });
            return;
          }
          const key = e instanceof ApiClientError ? e.message : "errors.unknown";
          toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
        },
      },
    ),
  );

  const pending = submitPost.isPending;
  const button = (
    <Button type="submit" disabled={pending} className={phone ? "w-full" : undefined}>
      {pending && (
        <HugeiconsIcon
          icon={Loading03Icon}
          strokeWidth={2}
          className="animate-spin"
          data-icon="inline-start"
        />
      )}
      {pending ? t("checking") : current ? t("save") : t("submit")}
    </Button>
  );

  return (
    <form noValidate onSubmit={submit} className={cn("grid gap-6", phone && "gap-0")}>
      <div className={cn(phone && "px-6")}>
        <Field label={t("url")} error={form.formState.errors.url} hint={t("hint")}>
          {(a) => (
            <Input
              {...a}
              {...form.register("url")}
              type="url"
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              autoComplete="off"
              enterKeyHint="done"
              readOnly={pending}
              placeholder="https://www.instagram.com/…"
            />
          )}
        </Field>
      </div>
      {phone ? <SheetFooter>{button}</SheetFooter> : <DialogFooter>{button}</DialogFooter>}
    </form>
  );
}
