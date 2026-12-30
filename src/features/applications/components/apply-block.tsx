"use client";

import { Dialog as DialogPrimitive } from "@base-ui/react/dialog";
import {
  AlertCircleIcon,
  ArrowLeft01Icon,
  CheckmarkCircle02Icon,
  Clock01Icon,
  Copy01Icon,
  InformationCircleIcon,
  InstagramIcon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLocale, useTranslations } from "next-intl";
import { useSearchParams } from "next/navigation";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { formatAmount } from "@/features/campaigns/components/listing-card";
import { profileCompleteness } from "@/features/creators/form";
import { useMyCreator } from "@/features/creators/hooks";
import { useMe } from "@/features/me/hooks";
import { Link } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { APPLICATION_NOTE_MIN, applyFloor } from "@/schemas";
import { type ApplyResult, useApply, useMyApplications } from "../hooks";

/**
 * The creator's action on a live listing: apply (with an optional note), then see the brand's
 * contacts. The deal itself happens off-platform. Shown to guests (log in), creators (apply or
 * the steps before it) and nobody else. On a bid listing (`bidCurrency` set) the creator also
 * names their price. One follower level under the minimum the note is required; lower, they cannot apply.
 */
export function ApplyBlock({
  campaignId,
  bidCurrency,
  requirements,
  ended,
}: {
  campaignId: string;
  bidCurrency?: string;
  requirements: ApplyRequirements;
  /**
   * Past the deadline: what to show instead of applying. A creator who already applied still gets
   * the applied state and the brand's contact (the server allows it for existing applications).
   */
  ended?: React.ReactNode;
}) {
  const t = useTranslations("listing.apply");
  const locale = useLocale();
  const { data: me, isPending } = useMe();
  const isCreator = me?.role === "creator";
  const mine = useMyApplications(isCreator && !!me?.creator);
  // A full profile is needed to apply (the server checks it too).
  const profile = useMyCreator(isCreator && !!me?.creator);
  const application = mine.data?.find((a) => a.campaign?.id === campaignId);
  const applied = !!application;
  const [contact, setContact] = useState<ApplyResult["contact"] | undefined>(undefined);

  if (ended && !applied) return ended;

  if (isPending) return null;

  // Brands and admins don't apply.
  if (me && !isCreator) return null;

  if (!me)
    return (
      <Block>
        <Button
          size="lg"
          className="w-full sm:w-auto"
          nativeButton={false}
          render={
            <Link href={{ pathname: "/login", query: { next: `/${locale}/campaigns/${campaignId}` } }} />
          }
        >
          {t("apply")}
        </Button>
        <Note>{t("loginNote")}</Note>
      </Block>
    );

  if (!me.creator)
    return (
      <Block>
        <Button
          size="lg"
          className="w-full sm:w-auto"
          nativeButton={false}
          render={<Link href="/me/profile" />}
        >
          {t("createProfile")}
        </Button>
        <Note>{t("noProfileNote")}</Note>
      </Block>
    );

  // Only approved creators with a full profile apply (founders, 2026-12-30). Rejected ones never do.
  if (me.creator.review_status === "rejected")
    return (
      <Block>
        <Button size="lg" className="w-full sm:w-auto" disabled>
          {t("apply")}
        </Button>
        <Note icon={AlertCircleIcon}>{t("rejectedNote")}</Note>
      </Block>
    );

  if (contact !== undefined) return <Contacts contact={contact} />;

  const percent = profile.data ? profileCompleteness(profile.data).total : null;
  // Applied before the rule, or being read still: a waiting profile must not flash the wrong step.
  const pending = me.creator.review_status === "pending";
  if (pending && (mine.isPending || profile.isPending)) return null;
  // Without an account yet the profile comes first: adding Instagram may be all that is missing.
  if (!applied && requirements.tooLow && (requirements.myFollowers !== null || percent === 100))
    return <TooLowAction requirements={requirements} />;
  if (!applied && percent !== null && percent < 100)
    return <IncompleteAction percent={percent} pending={pending} />;
  if (!applied && pending)
    return (
      <Block>
        <Button size="lg" className="w-full sm:w-auto" disabled>
          {t("apply")}
        </Button>
        <Note icon={Clock01Icon}>{t("pendingNote")}</Note>
      </Block>
    );

  return applied ? (
    <AlreadyApplied
      campaignId={campaignId}
      bid={
        bidCurrency && application?.bid_amount
          ? { amount: application.bid_amount, currency: bidCurrency }
          : null
      }
      onContact={setContact}
    />
  ) : (
    <ApplyAction
      campaignId={campaignId}
      bidCurrency={bidCurrency}
      requirements={requirements}
      onContact={setContact}
    />
  );
}

/** More than one follower level under the listing's minimum: what is needed, and what they have. */
function TooLowAction({ requirements: req }: { requirements: ApplyRequirements }) {
  const t = useTranslations("listing.apply");
  // Full numbers: 4,960 must not read as "5K".
  const format = new Intl.NumberFormat(useLocale()).format;
  return (
    <Block>
      <Button size="lg" className="w-full sm:w-auto" disabled>
        {t("apply")}
      </Button>
      <Note icon={AlertCircleIcon}>
        {t("tooLowNote", {
          needed: format(applyFloor(req.minFollowers)),
          count: format(req.myFollowers ?? 0),
        })}
      </Note>
    </Block>
  );
}

/**
 * Profile under 100%: the button looks like any other Apply, and pressing it says why not yet,
 * with a way straight into the profile (founders, 2026-12-08).
 */
function IncompleteAction({ percent, pending }: { percent: number; pending: boolean }) {
  const t = useTranslations("listing.apply");
  const [open, setOpen] = useState(false);
  return (
    <Block>
      <Button size="lg" className="w-full sm:w-auto" onClick={() => setOpen(true)}>
        {t("apply")}
      </Button>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle className="text-[1.1875rem] tracking-[-0.02em]">{t("incompleteTitle")}</DialogTitle>
          </DialogHeader>
          <p className="text-sm text-pretty text-muted-foreground tabular-nums">
            {t(pending ? "incompletePendingNote" : "incompleteNote", { percent })}
          </p>
          <DialogFooter>
            <Button variant="ghost" onClick={() => setOpen(false)}>
              {t("cancel")}
            </Button>
            <Button nativeButton={false} render={<Link href="/me" />}>
              {t("finishProfile")}
            </Button>
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </Block>
  );
}

function Block({ children }: { children: React.ReactNode }) {
  return <div className="grid justify-items-start gap-3">{children}</div>;
}

function Note({ children, icon }: { children: React.ReactNode; icon?: typeof Clock01Icon }) {
  return (
    <p className="flex items-start gap-2 text-sm text-pretty text-muted-foreground">
      {icon && <HugeiconsIcon icon={icon} strokeWidth={2} className="mt-0.5 size-4 shrink-0" />}
      {children}
    </p>
  );
}

function useApplyAction(campaignId: string, onContact: (c: ApplyResult["contact"]) => void) {
  const te = useTranslations();
  const apply = useApply(campaignId);
  const run = (input: { message?: string; bid_amount?: number } = {}, success?: string) =>
    apply.mutate(
      { message: input.message?.trim() || undefined, bid_amount: input.bid_amount },
      {
        onSuccess: (res) => {
          if (success) toast.success(success);
          onContact(res.contact);
        },
        onError: (e) => {
          const key = e instanceof ApiClientError ? e.message : "errors.unknown";
          toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
        },
      },
    );
  return { run, pending: apply.isPending };
}

/** What the listing asks for, as the apply page shows it. */
export type ApplyRequirements = {
  /** Minimum followers (0 = none). */
  minFollowers: number;
  /** The creator's own followers on the listing's network (null = no account). */
  myFollowers: number | null;
  /** Under the minimum: the note becomes required. */
  below: boolean;
  /** More than one level under the minimum: no applying. */
  tooLow: boolean;
  /** The brand's own words, shown as written. */
  text: string | null;
};

/**
 * Apply on its own full-screen page (a Base UI dialog styled as a page, so it opens at once with
 * no route change and no animation). `?apply=1` in the URL marks it open, so the phone's back
 * gesture closes it. Shows the requirements (checked minimum + the brand's text, clamped when long),
 * a note to the brand (optional when they fit, required when they don't) and a price on bid listings.
 */
function ApplyAction({
  campaignId,
  bidCurrency,
  requirements: req,
  onContact,
}: {
  campaignId: string;
  bidCurrency?: string;
  requirements: ApplyRequirements;
  onContact: (c: ApplyResult["contact"]) => void;
}) {
  const t = useTranslations("listing.apply");
  const tc = useTranslations("common");
  const te = useTranslations();
  const locale = useLocale();
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  const open = useSearchParams().get("apply") === "1";
  // Whether this page pushed the `?apply=1` entry (then closing goes back, not forward).
  const pushed = useRef(false);
  const [message, setMessage] = useState("");
  const [bid, setBid] = useState("");
  const [bidError, setBidError] = useState(false);
  const [noteError, setNoteError] = useState(false);
  const noteRequired = req.below;
  const bidAmount = Number(bid.replace(",", "."));

  // The native History API keeps it instant: Next syncs useSearchParams without a server trip.
  const openPage = () => {
    const url = new URL(window.location.href);
    url.searchParams.set("apply", "1");
    window.history.pushState(null, "", url);
    pushed.current = true;
  };
  const closePage = () => {
    if (pushed.current) {
      pushed.current = false;
      window.history.back();
      return;
    }
    const url = new URL(window.location.href);
    url.searchParams.delete("apply");
    window.history.replaceState(null, "", url);
  };

  const { run, pending } = useApplyAction(campaignId, (c) => {
    closePage();
    onContact(c);
  });
  const send = () => {
    const badBid = !!bidCurrency && !(Number.isFinite(bidAmount) && bidAmount > 0 && bidAmount <= 1_000_000);
    const badNote = noteRequired && message.trim().length < APPLICATION_NOTE_MIN;
    setBidError(badBid);
    setNoteError(badNote);
    if (badBid || badNote) return;
    run({ message, bid_amount: bidCurrency ? bidAmount : undefined }, t("sent"));
  };
  const hasRequirements = req.minFollowers > 0 || !!req.text?.trim();

  return (
    <Block>
      <Button size="lg" className="w-full sm:w-auto" onClick={openPage}>
        {t("apply")}
      </Button>
      <Note icon={InformationCircleIcon}>{t("helper")}</Note>

      <DialogPrimitive.Root open={open} onOpenChange={(o) => !o && !pending && closePage()}>
        <DialogPrimitive.Portal>
          <DialogPrimitive.Popup className="fixed inset-0 z-50 overflow-y-auto overscroll-contain bg-background text-sm outline-none">
            <header className="sticky top-0 z-10 bg-background/95 pt-[env(safe-area-inset-top)] backdrop-blur">
              <div className="mx-auto flex h-14 w-full max-w-xl items-center gap-1 px-3 sm:h-16 sm:px-4">
                <button
                  type="button"
                  aria-label={tc("back")}
                  disabled={pending}
                  onClick={closePage}
                  className="flex size-10 shrink-0 items-center justify-center rounded-full text-foreground/80 outline-none [transition:scale_160ms_var(--ease-out),background-color_150ms_ease] hover:bg-muted hover:text-foreground focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.97] disabled:opacity-50"
                >
                  <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} className="size-5" />
                </button>
                <DialogPrimitive.Title className="truncate text-[1.1875rem] font-semibold tracking-[-0.02em]">
                  {t("dialogTitle")}
                </DialogPrimitive.Title>
              </div>
            </header>

            <div className="mx-auto grid w-full max-w-xl gap-6 px-5 pt-2 pb-[calc(2rem+env(safe-area-inset-bottom))] sm:px-6">
              {bidCurrency && (
                <div className="grid gap-2">
                  <FieldLabel htmlFor="apply-bid" required>
                    {t("bid")}
                  </FieldLabel>
                  <div className="relative">
                    <Input
                      id="apply-bid"
                      value={bid}
                      onChange={(e) => {
                        setBid(e.target.value);
                        setBidError(false);
                      }}
                      inputMode="decimal"
                      placeholder="150"
                      required
                      aria-invalid={bidError || undefined}
                      aria-describedby={bidError ? "apply-bid-error" : undefined}
                      className="h-11 pr-14 tabular-nums"
                    />
                    <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted-foreground">
                      {bidCurrency}
                    </span>
                  </div>
                  {bidError && (
                    <p id="apply-bid-error" className="text-sm text-destructive">
                      {te("validation.bidRequired")}
                    </p>
                  )}
                </div>
              )}

              {hasRequirements && (
                <div className="grid gap-2.5 text-sm">
                  <p className="font-semibold tracking-[-0.01em]">{t("requirementsTitle")}</p>
                  {req.minFollowers > 0 && (
                    <div className="flex items-center gap-2">
                      <HugeiconsIcon
                        icon={req.below ? AlertCircleIcon : CheckmarkCircle02Icon}
                        strokeWidth={2}
                        className={cn(
                          "size-[1.125rem] shrink-0",
                          req.below ? "text-muted-foreground" : "text-mint-ink",
                        )}
                      />
                      <span className="flex-1 font-medium tabular-nums">
                        {t("minFollowersReq", { count: compact.format(req.minFollowers) })}
                      </span>
                      <span
                        className={cn("tabular-nums", req.below ? "text-muted-foreground" : "text-mint-ink")}
                      >
                        {req.myFollowers === null
                          ? t("youHaveNone")
                          : t("youHave", { count: compact.format(req.myFollowers) })}
                      </span>
                    </div>
                  )}
                  {req.text?.trim() && <BrandText text={req.text.trim()} />}
                </div>
              )}

              <div className="grid gap-2">
                <FieldLabel htmlFor="apply-message" required={noteRequired}>
                  {noteRequired ? (
                    t("noteRequired")
                  ) : (
                    <>
                      {t("note")}{" "}
                      <span className="font-normal text-muted-foreground">{t("noteOptional")}</span>
                    </>
                  )}
                </FieldLabel>
                <Textarea
                  id="apply-message"
                  value={message}
                  onChange={(e) => {
                    setMessage(e.target.value);
                    setNoteError(false);
                  }}
                  rows={4}
                  maxLength={500}
                  required={noteRequired}
                  placeholder={noteRequired ? t("noteRequiredPh") : t("notePh")}
                  aria-invalid={noteError || undefined}
                  aria-describedby={noteError ? "apply-message-error" : undefined}
                />
                <div className="flex items-start gap-3">
                  {noteError && (
                    <p id="apply-message-error" className="text-sm text-destructive">
                      {te("validation.noteMin")}
                    </p>
                  )}
                  <p className="ml-auto text-xs text-muted-foreground tabular-nums">{message.length}/500</p>
                </div>
              </div>

              <Button
                size="lg"
                className="w-full sm:w-auto sm:justify-self-end"
                disabled={pending}
                onClick={send}
              >
                {t("send")}
              </Button>
            </div>
          </DialogPrimitive.Popup>
        </DialogPrimitive.Portal>
      </DialogPrimitive.Root>
    </Block>
  );
}

/**
 * The brand's own words, as written. A muted box so it reads as their text, not ours. Long texts
 * are clamped to six lines with a "show more" toggle, so the note field stays in reach.
 */
function BrandText({ text }: { text: string }) {
  const tc = useTranslations("common");
  const [expanded, setExpanded] = useState(false);
  const long = text.length > 280 || text.split("\n").length > 6;
  return (
    <div className="mt-1 grid justify-items-start gap-1.5 rounded-2xl bg-muted px-3.5 py-3">
      <p
        className={cn(
          "leading-[1.45] font-medium text-pretty break-words whitespace-pre-line",
          long && !expanded && "line-clamp-6",
        )}
      >
        {text}
      </p>
      {long && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded((v) => !v)}
          className="rounded-sm font-semibold text-foreground underline-offset-4 outline-none hover:underline focus-visible:ring-4 focus-visible:ring-ring/25"
        >
          {expanded ? tc("showLess") : tc("showMore")}
        </button>
      )}
    </div>
  );
}

function FieldLabel({
  htmlFor,
  required,
  children,
}: {
  htmlFor: string;
  required?: boolean;
  children: React.ReactNode;
}) {
  return (
    <label htmlFor={htmlFor} className="text-sm font-medium">
      {children}
      {required && (
        <span aria-hidden className="ml-0.5 text-destructive">
          *
        </span>
      )}
    </label>
  );
}

/** Already applied: say so (and the bid), and let them see the contacts again (apply is idempotent). */
function AlreadyApplied({
  campaignId,
  bid,
  onContact,
}: {
  campaignId: string;
  bid: { amount: number; currency: string } | null;
  onContact: (c: ApplyResult["contact"]) => void;
}) {
  const t = useTranslations("listing.apply");
  const locale = useLocale();
  const { run, pending } = useApplyAction(campaignId, onContact);
  return (
    <Block>
      <p className="flex items-center gap-2 font-medium">
        <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={2} className="size-5 text-mint-ink" />
        {t("applied")}
      </p>
      {bid && (
        <p className="text-sm text-muted-foreground tabular-nums">
          {t("yourBid", { amount: formatAmount(bid.amount, locale), currency: bid.currency })}
        </p>
      )}
      <Button variant="outline" disabled={pending} onClick={() => run()}>
        {t("showContacts")}
      </Button>
    </Block>
  );
}

/** The brand's contacts after applying: tap to open, or copy. */
function Contacts({ contact }: { contact: ApplyResult["contact"] }) {
  const t = useTranslations("listing.apply");
  const rows = [
    contact?.instagram && {
      icon: InstagramIcon,
      href: `https://www.instagram.com/${contact.instagram}/`,
      value: `@${contact.instagram}`,
      copy: contact.instagram,
      external: true,
    },
  ].filter(Boolean) as {
    icon: typeof InstagramIcon;
    href: string;
    value: string;
    copy: string;
    external?: boolean;
  }[];

  return (
    <div className="grid gap-3">
      <p className="flex items-center gap-2 font-medium">
        <HugeiconsIcon icon={CheckmarkCircle02Icon} strokeWidth={2} className="size-5 text-mint-ink" />
        {t("applied")}
      </p>
      <p className="text-sm text-pretty text-muted-foreground">{t("contactsNote")}</p>
      {rows.length > 0 ? (
        // ph-no-capture: contacts never go into session replays.
        <div className="ph-no-capture grid gap-1 rounded-3xl bg-card p-3 shadow-(--shadow-soft)">
          {rows.map((r) => (
            <div key={r.value} className="flex items-center gap-2.5 px-2 py-1.5">
              <HugeiconsIcon
                icon={r.icon}
                strokeWidth={2}
                className="size-4 shrink-0 text-muted-foreground"
              />
              <a
                href={r.href}
                {...(r.external ? { target: "_blank", rel: "noopener noreferrer nofollow" } : {})}
                className="min-w-0 truncate font-medium tabular-nums hover:underline"
              >
                {r.value}
              </a>
              <button
                type="button"
                aria-label={t("copy")}
                onClick={async () => {
                  try {
                    await navigator.clipboard.writeText(r.copy);
                    toast.success(t("copied"));
                  } catch {
                    toast.error(t("copyFailed"));
                  }
                }}
                className={cn(
                  "ml-auto flex size-8 shrink-0 items-center justify-center rounded-full text-muted-foreground outline-none",
                  "[transition:scale_160ms_var(--ease-out),background-color_150ms_ease] hover:bg-muted hover:text-foreground",
                  "focus-visible:ring-4 focus-visible:ring-ring/25 active:scale-[0.97]",
                )}
              >
                <HugeiconsIcon icon={Copy01Icon} strokeWidth={2} className="size-4" />
              </button>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-sm text-muted-foreground">{t("noContacts")}</p>
      )}
    </div>
  );
}
