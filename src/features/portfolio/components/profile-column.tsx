"use client";

import { Popover } from "@base-ui/react/popover";
import {
  Exchange01Icon,
  Home03Icon,
  Location01Icon,
  Megaphone01Icon,
  PencilEdit02Icon,
  Share08Icon,
  Tick02Icon,
  VideoReplayIcon,
  Wallet02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useLayoutEffect, useRef, useState } from "react";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Button } from "@/components/ui/button";
import { FollowersMenu, SocialProblems } from "@/features/creators/components/social-check";
import { dealOpen } from "@/features/creators/form";
import { useMyCreator } from "@/features/creators/hooks";
import { useMe } from "@/features/me/hooks";
import { Link } from "@/i18n/navigation";
import { useMediaQuery } from "@/lib/use-media-query";
import { cn } from "@/lib/utils";
import {
  CITIES,
  DEAL_FORMATS,
  normalizeCategories,
  type Portfolio,
  type PortfolioCreator,
  SHOOT_OPTIONS,
} from "@/schemas";
import { ownsPage, useCount, useShareLink } from "../hooks";
import { ContactButton } from "./contact";
import { StatsList, StatsRow, StatsTiles } from "./stats";
import { VerifiedBadge } from "./verified-badge";

/**
 * Who the creator is and how to reach them (Figma "Profile"). Computers: the left column, whole and always
 * on screen while the work scrolls on the right (founders, 2026-12-27); on low windows it tightens
 * (`short`, `shorter`, `shortest`) and only a very low one scrolls inside it. Phones: centred, above the work.
 */
export function ProfileColumn({
  portfolio: p,
  owner,
  onAddVideo,
}: {
  portfolio: Portfolio;
  /** The creator on their own page, editing. */
  owner: boolean;
  onAddVideo: () => void;
}) {
  const t = useTranslations("portfolio");
  const tt = useTranslations("taxonomy");
  const count = useCount();
  const c = p.creator;
  const city = (CITIES as readonly string[]).includes(c.city) ? tt(`cities.${c.city}` as never) : c.city;
  const brands = p.brands.filter((b) => b.video_count > 0).length;
  const hasStats = p.stats.total != null;
  // The owner's figure opens the last check and a refresh, and is there before the first check too.
  const { data: profile } = useMyCreator(owner);
  const mine = owner ? profile : null;
  const followers = c.instagram?.followers;

  return (
    <aside
      className={cn(
        "flex min-w-0 flex-col gap-5 text-center",
        // Nav (100px, 72px on low windows) + 24px under it: the column always ends inside the window.
        "lg:sticky lg:top-6 lg:max-h-[calc(100dvh-7.75rem)] lg:[scrollbar-width:thin] lg:gap-5.5 lg:self-start lg:overflow-y-auto lg:text-left",
        "short:max-h-[calc(100dvh-6.25rem)] short:gap-4 shorter:gap-2.5",
      )}
    >
      <div className="flex flex-col items-center gap-4 lg:items-start short:flex-row short:items-center short:gap-3.5">
        <NamedAvatar
          name={c.display_name}
          src={c.avatar_url}
          className="size-24 shadow-(--shadow-raised) ring-4 ring-background lg:size-28 lg:ring-0 short:size-20 shortest:size-16"
          fallbackClassName="text-3xl short:text-xl"
        />
        <div className="max-w-full min-w-0">
          <h1 className="text-[1.75rem] leading-[1.1] font-bold tracking-[-0.03em] text-balance break-words lg:text-[2.125rem] short:text-2xl">
            {c.display_name}
            {/* The no-break space keeps the check on the line of the last word. */}
            {"\u00a0"}
            <VerifiedBadge status={c.review_status} className="align-[-0.06em]" />
          </h1>
          <p className="mt-1 truncate text-[15px] text-muted-foreground">
            @{c.handle} <span aria-hidden>·</span> {city}
          </p>
        </div>
      </div>

      <dl className="flex justify-center gap-10 lg:grid lg:grid-cols-2 lg:gap-4">
        {mine && c.instagram ? (
          <Big
            value={
              <FollowersMenu
                creator={mine}
                className="inline-flex items-center gap-1.5 after:absolute after:-inset-x-3 after:-inset-y-1.5 after:rounded-2xl after:[transition:background-color_150ms_ease] hover:after:bg-foreground/[0.04] focus-visible:after:ring-4 focus-visible:after:ring-ring/25 aria-expanded:after:bg-foreground/[0.04]"
              >
                {followers != null ? count(followers) : "–"}
              </FollowersMenu>
            }
            label={t("followers")}
          />
        ) : (
          followers != null && <Big value={count(followers)} label={t("followers")} />
        )}
        {brands > 0 && <Big value={String(brands)} label={t("brandsWorked", { count: brands })} />}
      </dl>
      {mine && <SocialProblems creator={mine} className="justify-items-center lg:justify-items-start" />}

      <Topics categories={c.categories} />
      {c.bio && <Bio text={c.bio} />}

      {hasStats ? (
        <>
          <div className="hidden lg:block">
            <StatsList stats={p.stats} owner={owner} />
          </div>
          <div className={cn("lg:hidden", !owner && "mt-3 text-left")}>
            {owner ? <StatsRow stats={p.stats} /> : <StatsTiles stats={p.stats} />}
          </div>
        </>
      ) : (
        owner && p.videos.length > 0 && <p className="text-sm text-muted-foreground">{t("stats.waiting")}</p>
      )}

      <Actions creator={c} owner={owner} onAddVideo={onAddVideo} />
      {/* The owner edits these in their profile; here they are for brands. */}
      {!owner && <Terms creator={c} />}
    </aside>
  );
}

const Big = ({ value, label }: { value: React.ReactNode; label: string }) => (
  <div className="relative flex flex-col-reverse">
    <dt className="text-[13px] text-muted-foreground">{label}</dt>
    <dd className="text-[1.875rem] leading-[1.15] font-bold tracking-[-0.035em] tabular-nums lg:text-[2.125rem] short:text-[1.75rem]">
      {value}
    </dd>
  </div>
);

/** The first three. "+N" opens every topic the creator chose, over the page, so the column keeps its height. */
function Topics({ categories }: { categories: string[] }) {
  const t = useTranslations("portfolio");
  const tt = useTranslations("taxonomy.categories");
  // The same window as `shortest` in globals.css: one line of topics.
  const low = useMediaQuery("(min-width: 64rem) and (height < 46rem)");
  const column = useMediaQuery("(min-width: 64rem)");
  const all = normalizeCategories(categories);
  if (!all.length) return null;
  const shown = all.slice(0, low ? 2 : 3);
  const rest = all.length - shown.length;
  const chip = "inline-flex h-6.5 items-center rounded-full px-2.5 text-xs font-medium";
  const topic = (c: (typeof all)[number]) => (
    <li key={c} className={cn(chip, "bg-brand-soft text-brand-ink")}>
      {tt(c)}
    </li>
  );
  return (
    <ul className="flex flex-wrap justify-center gap-x-1 gap-y-1.5 lg:justify-start">
      {shown.map(topic)}
      {rest > 0 && (
        <li>
          <Popover.Root>
            <Popover.Trigger
              aria-label={t("moreTopics", { count: rest })}
              className={cn(
                chip,
                "relative press bg-foreground/[0.07] text-foreground outline-none after:absolute after:-inset-2 hover:bg-foreground/[0.12] focus-visible:ring-4 focus-visible:ring-ring/25 data-popup-open:bg-foreground/[0.12]",
              )}
            >
              +{rest}
            </Popover.Trigger>
            <Popover.Portal>
              <Popover.Positioner
                align={column ? "start" : "center"}
                sideOffset={8}
                collisionPadding={16}
                className="z-50"
              >
                <Popover.Popup className="max-h-(--available-height) w-80 max-w-(--available-width) origin-(--transform-origin) overflow-y-auto rounded-2xl bg-popover p-4 text-popover-foreground shadow-(--shadow-float) ring-1 ring-foreground/5 outline-none [transition:opacity_200ms_var(--ease-out),scale_200ms_var(--ease-out)] data-ending-style:scale-95 data-ending-style:opacity-0 data-ending-style:duration-150 data-starting-style:scale-95 data-starting-style:opacity-0 dark:ring-white/10">
                  <Popover.Title className="text-[13px] font-medium tracking-normal text-muted-foreground">
                    {t("topics")}
                  </Popover.Title>
                  <ul className="mt-2.5 flex flex-wrap gap-x-1 gap-y-1.5">{all.map(topic)}</ul>
                </Popover.Popup>
              </Popover.Positioner>
            </Popover.Portal>
          </Popover.Root>
        </li>
      )}
    </ul>
  );
}

/** Cut to what the column has room for, with "Daha çox" only when something is really hidden. */
function Bio({ text }: { text: string }) {
  const t = useTranslations("portfolio");
  const ref = useRef<HTMLParagraphElement>(null);
  const [cut, setCut] = useState(false);
  const [open, setOpen] = useState(false);
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setCut(el.scrollHeight > el.clientHeight + 2);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [text, open]);
  return (
    <div>
      <p
        ref={ref}
        className={cn(
          "text-[15px] leading-[1.45] text-pretty break-words whitespace-pre-line text-muted-foreground",
          !open && "line-clamp-5 lg:line-clamp-4 short:line-clamp-3 shorter:line-clamp-2",
        )}
      >
        {text}
      </p>
      {(cut || open) && (
        <button
          type="button"
          onClick={() => setOpen((o) => !o)}
          className="relative text-sm font-medium outline-none after:absolute after:-inset-2 hover:underline focus-visible:underline"
        >
          {open ? t("bioLess") : t("bioMore")}
        </button>
      )}
    </div>
  );
}

const ROUND =
  "size-11 max-lg:size-12 rounded-full bg-muted border-transparent text-foreground hover:bg-[color-mix(in_oklch,var(--muted),var(--foreground)_6%)]";

/**
 * What this viewer can do. A brand or a visitor: contact, and nothing beside it (founders, 2026-12-28). The
 * owner: their tools and share. Another creator can't contact, so they get share alone.
 */
function Actions({
  creator: c,
  owner,
  onAddVideo,
}: {
  creator: PortfolioCreator;
  owner: boolean;
  onAddVideo: () => void;
}) {
  const t = useTranslations("portfolio");
  const { data: me } = useMe();
  const { share, copied } = useShareLink({ handle: c.handle, title: c.display_name });
  const shareButton = (
    <Button variant="secondary" size="icon-lg" className={ROUND} onClick={share} aria-label={t("share")}>
      <HugeiconsIcon icon={copied ? Tick02Icon : Share08Icon} strokeWidth={2} className="size-5" />
    </Button>
  );
  if (owner)
    return (
      <div className="flex gap-2">
        <Button
          className="flex-1 text-[15px] font-semibold max-lg:h-12 max-[22rem]:px-3!"
          onClick={onAddVideo}
        >
          {/* The narrowest phones have room for the words only. */}
          <HugeiconsIcon
            icon={VideoReplayIcon}
            strokeWidth={2}
            data-icon="inline-start"
            className="max-[22rem]:hidden"
          />
          {t("owner.addVideo")}
        </Button>
        <Button
          variant="secondary"
          size="icon-lg"
          className={ROUND}
          nativeButton={false}
          aria-label={t("owner.editProfile")}
          render={<Link href="/me/profile" />}
        >
          <HugeiconsIcon icon={PencilEdit02Icon} strokeWidth={2} className="size-5" />
        </Button>
        {shareButton}
      </div>
    );
  if (me?.role === "creator" && !ownsPage(me, c.handle))
    return <div className="flex max-lg:justify-center">{shareButton}</div>;
  return (
    <ContactBar inPage={me?.role === "creator"}>
      <ContactButton creator={c} className="flex-1 max-lg:h-12" />
    </ContactBar>
  );
}

/**
 * Phones: floats over the page, above the home indicator. Computers: a plain row. The owner looking as a
 * brand has the app's own bar down there, so for them the button stays in the page.
 */
function ContactBar({ inPage, children }: { inPage: boolean; children: React.ReactNode }) {
  return (
    <div
      className={cn(
        "flex",
        !inPage &&
          "max-lg:fixed max-lg:inset-x-3 max-lg:bottom-[calc(0.75rem+env(safe-area-inset-bottom))] max-lg:z-40 max-lg:mx-auto max-lg:max-w-md max-lg:rounded-full max-lg:bg-card/90 max-lg:p-2 max-lg:shadow-(--shadow-float) max-lg:ring-1 max-lg:ring-foreground/[0.06] max-lg:backdrop-blur-md",
      )}
    >
      {children}
    </div>
  );
}

const TERM_ICON = {
  at_home: Home03Icon,
  at_brand_location: Location01Icon,
  paid: Wallet02Icon,
  barter: Exchange01Icon,
  collab: Megaphone01Icon,
} as const;

/** Where they film and how they work with brands: two different kinds of data, never mixed with topics. */
function Terms({ creator: c }: { creator: PortfolioCreator }) {
  const t = useTranslations("portfolio");
  const tt = useTranslations("taxonomy");
  const places = SHOOT_OPTIONS.filter((o) => c.shoot_options.includes(o));
  const deals = DEAL_FORMATS.filter((f) => dealOpen(c, f));
  if (!places.length && !deals.length) return null;
  const chips = [
    ...places.map((o) => ({ key: o, icon: TERM_ICON[o], label: tt(`shootOptions.${o}`) })),
    ...deals.map((f) => ({ key: f, icon: TERM_ICON[f], label: tt(`dealFormats.${f}`) })),
  ];
  const row = "flex items-center gap-2.5 text-sm shortest:gap-1.5 shortest:text-[13px]";
  const icon = "size-[18px] shrink-0 text-muted-foreground shortest:size-4";
  return (
    <section className="mt-3 text-left lg:mt-0">
      <h2 className="text-xl font-semibold lg:text-[13px] lg:font-medium lg:tracking-normal lg:text-muted-foreground shortest:sr-only">
        {t("termsTitle")}
      </h2>
      {/* Phones: neutral chips (Figma), on the left like the sections around them. */}
      <ul className="mt-3 flex flex-wrap gap-1.5 lg:hidden">
        {chips.map((x) => (
          <li
            key={x.key}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-muted px-3 text-[13px] font-medium"
          >
            <HugeiconsIcon icon={x.icon} strokeWidth={2} className="size-4 text-muted-foreground" />
            {x.label}
          </li>
        ))}
      </ul>
      <ul className="mt-2.5 hidden gap-2.5 lg:grid short:mt-2 short:gap-1.5 shortest:mt-0 shortest:flex shortest:flex-wrap shortest:gap-x-4 shortest:gap-y-1">
        {places.map((o) => (
          <li key={o} className={row}>
            <HugeiconsIcon icon={TERM_ICON[o]} strokeWidth={1.75} className={icon} />
            {tt(`shootOptions.${o}`)}
          </li>
        ))}
        {deals.length > 0 && (
          <li className={row}>
            <HugeiconsIcon icon={TERM_ICON.paid} strokeWidth={1.75} className={icon} />
            {deals.map((f) => tt(`dealFormats.${f}`)).join(" · ")}
          </li>
        )}
      </ul>
    </section>
  );
}
