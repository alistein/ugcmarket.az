"use client";

import type { MouseEvent } from "react";
import { ArrowDown01Icon, Cancel01Icon, Tick02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLocale, useNow, useTranslations } from "next-intl";
import { formatDate } from "@/components/dashboard/format";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import {
  APPLICATION_STAGES,
  type ApplicationProgress as Progress,
  type ApplicationStage as Stage,
} from "@/schemas";

/**
 * How far the brand has got with the creator's application (spec "Application status for creators"):
 * the four steps as a small timeline, a word for the meta line when the steps cannot say it, and one plain note when there is something to
 * say. Nothing animates: the list is opened many times a day.
 */

const DAY = 86_400_000;
/** "Sent" turns into "not seen yet" after this long. */
const NOT_SEEN_DAYS = 3;
/** With no news for this long the card says the reply is up to the brand. */
const WAITING_DAYS = 7;

type View = {
  /** Said next to the brand's name. What happened is in the steps, so only what they cannot say. */
  status: "listing_closed" | "not_seen" | null;
  note: "contactHint" | "waitingHint" | null;
  closed: boolean;
};

/** What the card shows, from the server's progress and the time now. */
export function useProgressView(p: Progress, createdAt: string): View {
  const now = useNow().getTime();
  if (p.latest === "accepted" || p.latest === "declined") return { status: null, note: null, closed: false };
  if (!p.listing_open) return { status: "listing_closed", note: null, closed: true };
  const quiet = now - Date.parse(p.latest_at) >= WAITING_DAYS * DAY;
  const unseen = p.stage === "sent" && now - Date.parse(createdAt) >= NOT_SEEN_DAYS * DAY;
  return {
    status: unseen ? "not_seen" : null,
    note: quiet ? "waitingHint" : p.stage === "contact" ? "contactHint" : null,
    closed: false,
  };
}

type StepKind = Progress["events"][number] | "result";

const labelOf = (kind: StepKind, expired: boolean) => (kind === "declined" && expired ? "expired" : kind);

/** A step counts only when it happened: a brand can accept without ever opening Instagram. */
function stepDone(stage: Stage, events: Progress["events"]) {
  const did = (...kinds: Progress["events"]) => kinds.some((k) => events.includes(k));
  if (stage === "seen") return did("seen", "profile_viewed");
  if (stage === "contact") return did("instagram_clicked", "contacts_opened");
  if (stage === "result") return did("accepted", "declined");
  return true;
}

/**
 * The steps top to bottom: the day it happened, a ticked dot, what happened. Steps that have not
 * happened keep an empty ring and no day.
 */
export function ProgressSteps({
  progress: p,
  closed,
  expired = false,
}: {
  progress: Progress;
  closed: boolean;
  /** Declined because the listing ended with no answer: nobody else was chosen instead. */
  expired?: boolean;
}) {
  const t = useTranslations("myApplications.progress");
  const lang = useLocale() as Locale;
  const reached = APPLICATION_STAGES.indexOf(p.stage);
  const did = (k: Progress["events"][number]) => p.events.includes(k);
  const result = did("accepted") ? "accepted" : did("declined") ? "declined" : "result";
  // The four steps, plus a row of its own for a profile view or opened contact details once they
  // happen: everything the brand did shows, nothing is folded into another step.
  const rows: StepKind[] = [
    "sent",
    "seen",
    ...(did("profile_viewed") ? (["profile_viewed"] as const) : []),
    ...(did("contacts_opened") ? (["contacts_opened"] as const) : []),
    "instagram_clicked",
    result,
  ];
  const steps = rows.map((kind) => ({
    kind,
    done: kind !== "result" && did(kind),
    at: kind === "result" ? undefined : p.at[kind],
    times: kind === "result" ? undefined : p.times[kind],
  }));
  const on = closed ? "bg-muted-foreground" : "bg-primary";

  return (
    <ol
      aria-label={t("aria", { step: reached + 1, label: t(`steps.${labelOf(p.latest, expired)}`) })}
      className="m-0 flex list-none flex-col p-0"
    >
      {steps.map((s, i) => {
        const next = steps[i + 1];
        return (
          <li key={s.kind} className="flex gap-3">
            <span
              className={cn(
                "w-12 shrink-0 pt-0.5 text-xs whitespace-nowrap tabular-nums",
                s.kind === p.latest && !closed ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {s.done && s.at ? formatDate(s.at, lang) : ""}
            </span>
            <span className="flex flex-col items-center" aria-hidden="true">
              <span
                className={cn(
                  "flex size-5 shrink-0 items-center justify-center rounded-full",
                  !s.done
                    ? "border-[1.5px] border-border"
                    : s.kind === "accepted"
                      ? "bg-mint-ink text-background"
                      : s.kind === "declined"
                        ? "bg-muted-foreground text-background"
                        : cn(on, closed ? "text-background" : "text-primary-foreground"),
                )}
              >
                {s.done && (
                  <HugeiconsIcon
                    icon={s.kind === "declined" ? Cancel01Icon : Tick02Icon}
                    strokeWidth={3}
                    className="size-3"
                  />
                )}
              </span>
              {next && <span className={cn("min-h-3 w-px flex-1", s.done && next.done ? on : "bg-border")} />}
            </span>
            <span
              className={cn(
                "min-w-0 flex-1 text-sm [overflow-wrap:anywhere]",
                next && "pb-3",
                s.done && !closed ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {t(`steps.${labelOf(s.kind, expired)}`)}
              {s.times && (
                <span className="whitespace-nowrap text-muted-foreground tabular-nums">
                  {" · "}
                  {t("times", { count: s.times })}
                </span>
              )}
            </span>
          </li>
        );
      })}
    </ol>
  );
}

/**
 * The card at rest: the last thing that happened, four small bars for the steps and a chevron. A filled
 * row, so it reads as something to tap; it opens the steps underneath.
 */
export function ProgressSummary({
  progress: p,
  closed,
  expired = false,
  open,
  controls,
  onToggle,
}: {
  progress: Progress;
  closed: boolean;
  /** See ProgressSteps. */
  expired?: boolean;
  open: boolean;
  /** The id of the panel this opens. */
  controls: string;
  onToggle: (e: MouseEvent) => void;
}) {
  const t = useTranslations("myApplications.progress");
  const lang = useLocale() as Locale;
  const on = closed ? "bg-muted-foreground" : "bg-primary";

  return (
    <button
      type="button"
      aria-expanded={open}
      aria-controls={controls}
      onClick={onToggle}
      className="flex min-h-11 w-full cursor-pointer items-center gap-3 rounded-xl bg-muted px-3 py-2 text-left transition-[scale] duration-160 ease-out outline-none focus-visible:ring-3 focus-visible:ring-primary/30 active:scale-[0.97]"
    >
      <span className="flex shrink-0 gap-0.5" aria-hidden="true">
        {APPLICATION_STAGES.map((stage) => (
          <span
            key={stage}
            className={cn(
              "h-1.5 w-2.5 rounded-full",
              !stepDone(stage, p.events)
                ? "bg-foreground/15"
                : stage === "result" && p.latest === "accepted"
                  ? "bg-mint-ink"
                  : on,
            )}
          />
        ))}
      </span>
      <span className="min-w-0 flex-1 text-sm font-medium [overflow-wrap:anywhere]">
        {t(`steps.${labelOf(p.latest, expired)}`)}
        <span className="font-normal whitespace-nowrap text-muted-foreground">
          {" "}
          · {formatDate(p.latest_at, lang)}
        </span>
      </span>
      <HugeiconsIcon
        icon={ArrowDown01Icon}
        strokeWidth={2}
        aria-hidden="true"
        className={cn(
          "size-4 shrink-0 text-muted-foreground transition-[rotate] duration-200 ease-out",
          open && "rotate-180",
        )}
      />
    </button>
  );
}
