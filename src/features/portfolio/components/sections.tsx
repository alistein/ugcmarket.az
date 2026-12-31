"use client";

import {
  Add01Icon,
  Delete02Icon,
  Folder01Icon,
  MoreHorizontalIcon,
  PencilEdit02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { NamedAvatar } from "@/components/shared/named-avatar";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Link } from "@/i18n/navigation";
import { thumb } from "@/lib/image";
import { portfolioPath } from "@/lib/portfolio";
import { folderCards } from "@/lib/portfolio-folders";
import { cn } from "@/lib/utils";
import type { Portfolio, PortfolioBrand, PortfolioFolder, PortfolioVideo } from "@/schemas";
import { useCount, useFolderName } from "../hooks";

/** "Portfoliolar 4" with an optional action on the right. */
export function SectionHead({
  title,
  count,
  action,
  id,
}: {
  title: React.ReactNode;
  count?: number;
  action?: React.ReactNode;
  id?: string;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4">
      <h2
        id={id}
        className="min-w-0 text-xl leading-tight font-semibold tracking-[-0.025em] break-words lg:text-[1.375rem]"
      >
        {title}
        {count != null && (
          <span className="ml-2 font-medium text-muted-foreground/70 tabular-nums">{count}</span>
        )}
      </h2>
      {action}
    </div>
  );
}

export const TEXT_ACTION =
  "relative shrink-0 text-sm text-muted-foreground outline-none [transition:color_150ms_ease] after:absolute after:-inset-3 focus-visible:text-foreground focus-visible:underline active:text-foreground [@media(hover:hover)_and_(pointer:fine)]:hover:text-foreground";

/** A row that scrolls sideways to the screen's edges on phones. */
const ROW =
  "-mx-5 flex gap-3 overflow-x-auto overscroll-x-contain px-5 pb-1 [scrollbar-width:none] sm:mx-0 sm:px-0";

/**
 * Brands the creator worked with. A tap shows the videos made for that brand (the proof: brands are not
 * verified). The owner also sees brands without a video yet, and a tap on one opens its editor to add them
 * (founder, 2026-12-29); new brands are added here too. Without a brand the owner sees the "+" alone and
 * nobody else sees the section: `showsBrands` (lib/portfolio-folders.ts), asked by the page.
 */
export function BrandsSection({
  brands,
  selected,
  onSelect,
  onAdd,
  onEdit,
}: {
  brands: PortfolioBrand[];
  selected: string | null;
  onSelect: (id: string | null) => void;
  onAdd?: () => void;
  onEdit?: (brand: PortfolioBrand) => void;
}) {
  const t = useTranslations("portfolio.brands");
  const [all, setAll] = useState(false);
  const item =
    "group w-19 shrink-0 snap-start rounded-2xl text-center outline-none [transition:scale_160ms_var(--ease-out)] active:scale-[0.97] lg:w-21";
  const logo =
    "mx-auto size-17 rounded-[18px] shadow-(--shadow-soft) ring-1 ring-foreground/[0.07] group-focus-visible:ring-4 group-focus-visible:ring-ring/40";
  const name = "mt-2 block truncate text-xs font-medium";
  return (
    <section>
      <SectionHead
        title={t("title")}
        count={brands.length || undefined}
        action={
          // Only when the row really hides something: 4 fit on a phone, 8 on a computer.
          brands.length > 4 && (
            <button
              type="button"
              onClick={() => setAll((a) => !a)}
              aria-expanded={all}
              className={cn(TEXT_ACTION, brands.length <= 8 && "lg:hidden")}
            >
              {all ? t("less") : t("all")}
            </button>
          )
        }
      />
      <ul className={cn(ROW, "mt-3.5 -ml-6 gap-2 lg:-ml-2 lg:gap-4", all && "flex-wrap gap-y-4")}>
        {brands.map((b) => {
          // Nothing to show for it yet: the tap opens the editor instead of an empty feed.
          const edit = b.video_count === 0 && b.editable ? onEdit : undefined;
          return (
            <li key={b.id} className="contents">
              <button
                type="button"
                aria-pressed={edit ? undefined : selected === b.id}
                onClick={() => (edit ? edit(b) : onSelect(selected === b.id ? null : b.id))}
                className={item}
              >
                <NamedAvatar
                  name={b.name}
                  src={b.avatar_url}
                  square
                  className={cn(logo, selected === b.id && "ring-2 ring-foreground")}
                  fallbackClassName="text-lg"
                />
                <span className={name}>{b.name}</span>
              </button>
            </li>
          );
        })}
        {onAdd && (
          <li className="contents">
            <button type="button" onClick={onAdd} className={item}>
              <span className={cn(logo, "flex items-center justify-center bg-card")}>
                <Plus />
              </span>
              <span className={cn(name, "whitespace-normal text-muted-foreground")}>{t("add")}</span>
            </button>
          </li>
        )}
      </ul>
    </section>
  );
}

const Plus = () => (
  <span className="flex size-10 items-center justify-center rounded-full bg-muted">
    <HugeiconsIcon icon={Add01Icon} strokeWidth={2} className="size-4.5" />
  </span>
);

/**
 * "Portfoliolar": every folder is a page with its own link. Which cards there are is decided in
 * `folderCards` (lib/portfolio-folders.ts); this only draws them. "Əməkdaşlıqlar" is the first, not a section
 * of its own (founder, 2026-12-29), and until a video is linked to a brand the owner sees it as a placeholder.
 */
export function FoldersSection({
  portfolio: p,
  editing,
  onOpen,
  selected,
  query = "",
}: {
  portfolio: Portfolio;
  /** The owner's tools. Omitted: the page as brands see it. */
  editing?: {
    onNew: () => void;
    /** Fills "Əməkdaşlıqlar": the brand to choose videos for, or null to add one. */
    onCollab: (brand: PortfolioBrand | null) => void;
    /** "⋯" on a card. */
    onManage: (folder: PortfolioFolder, action: FolderAction) => void;
  };
  /** Shows the folder's videos in place instead of opening its page (the applicant window). */
  onOpen?: (folder: PortfolioFolder) => void;
  selected?: string | null;
  /** Kept on the folder links ("?view=public" while the owner looks as a brand). */
  query?: string;
}) {
  const t = useTranslations("portfolio");
  const nameOf = useFolderName();
  const cards = folderCards(p, { editing: !!editing });
  const videos = new Map(p.videos.map((v) => [v.id, v]));
  const inside = (f: PortfolioFolder) => (
    <>
      <FolderCover folder={f} videos={videos} selected={selected === f.id} />
      <span className="mt-2.5 block truncate text-sm font-semibold tracking-[-0.01em]">{nameOf(f)}</span>
      <FolderMeta folder={f} />
    </>
  );
  if (!cards.length) return null;
  return (
    <section>
      <SectionHead
        title={t("folders.title")}
        count={cards.filter((c) => c.type === "folder").length || undefined}
      />
      <ul className={cn(ROW, "mt-3.5 lg:flex-wrap lg:gap-x-4 lg:gap-y-6")}>
        {cards.map((card) => {
          if (card.type === "new")
            return (
              <AddTile
                key="new"
                title={t("folders.new")}
                hint={t("folders.newHint")}
                onClick={() => editing?.onNew()}
              />
            );
          if (card.type === "collabs-placeholder")
            return (
              <AddTile
                key="collabs"
                title={t("folders.collabs")}
                hint={t(card.brand ? "folderPage.chooseVideos" : "brands.add")}
                onClick={() => editing?.onCollab(card.brand)}
              />
            );
          const f = card.folder;
          return (
            // With "⋯" on it the whole card presses, not the link under the button.
            <li
              key={f.id}
              className="relative w-37 shrink-0 snap-start [transition:scale_160ms_var(--ease-out)] has-[>:is(a,[aria-pressed]):active]:scale-[0.97]"
            >
              {onOpen ? (
                <button
                  type="button"
                  aria-pressed={selected === f.id}
                  onClick={() => onOpen(f)}
                  className="group block w-full text-left outline-none"
                >
                  {inside(f)}
                </button>
              ) : (
                <Link
                  href={portfolioPath(p.creator.handle, f.slug) + query}
                  className="group block outline-none"
                >
                  {inside(f)}
                </Link>
              )}
              {editing && card.manageable && (
                <FolderMenu name={f.name} onAction={(a) => editing.onManage(f, a)} />
              )}
            </li>
          );
        })}
      </ul>
    </section>
  );
}

/** A folder that isn't there yet. */
function AddTile({ title, hint, onClick }: { title: string; hint: string; onClick: () => void }) {
  return (
    <li className="contents">
      <button
        type="button"
        onClick={onClick}
        className="group block w-37 shrink-0 snap-start text-left outline-none [transition:scale_160ms_var(--ease-out)] active:scale-[0.97]"
      >
        <span className="flex aspect-square items-center justify-center rounded-[18px] bg-card shadow-(--shadow-soft) ring-1 ring-foreground/[0.07] group-focus-visible:ring-4 group-focus-visible:ring-ring/40">
          <Plus />
        </span>
        <span className="mt-2.5 block text-sm font-semibold tracking-[-0.01em]">{title}</span>
        <span className="block text-xs text-muted-foreground">{hint}</span>
      </button>
    </li>
  );
}

export type FolderAction = "editFolder" | "deleteFolder";

function FolderMenu({ name, onAction }: { name: string; onAction: (action: FolderAction) => void }) {
  const t = useTranslations("portfolio.owner");
  return (
    <DropdownMenu>
      <DropdownMenuTrigger
        aria-label={t("folderMenu", { name })}
        className="absolute top-2 right-2 flex size-8 press items-center justify-center rounded-full bg-black/45 text-white backdrop-blur-md outline-none after:absolute after:-inset-2 focus-visible:ring-4 focus-visible:ring-ring/40 aria-expanded:bg-black/60"
      >
        <HugeiconsIcon icon={MoreHorizontalIcon} strokeWidth={2.5} className="size-4.5" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" sideOffset={6} className="w-44">
        <DropdownMenuItem onClick={() => onAction("editFolder")}>
          <HugeiconsIcon icon={PencilEdit02Icon} strokeWidth={2} />
          {t("edit")}
        </DropdownMenuItem>
        <DropdownMenuItem variant="destructive" onClick={() => onAction("deleteFolder")}>
          <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} />
          {t("delete")}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}

function FolderMeta({ folder: f }: { folder: PortfolioFolder }) {
  const t = useTranslations("portfolio.folders");
  const count = useCount();
  return (
    <span className="block text-xs text-muted-foreground">
      {!f.video_count
        ? t("empty")
        : f.total_views != null
          ? t("views", { n: count(f.total_views) })
          : t("count", { count: f.video_count })}
    </span>
  );
}

/** The folder's first four videos. Fewer fill the square without holes. */
function FolderCover({
  folder: f,
  videos,
  selected,
}: {
  folder: PortfolioFolder;
  videos: Map<string, PortfolioVideo>;
  selected?: boolean;
}) {
  const covers = f.item_ids.flatMap((id) => videos.get(id)?.cover_url ?? []).slice(0, 4);
  return (
    <span
      className={cn(
        "relative grid aspect-square grid-cols-2 grid-rows-2 gap-0.5 overflow-hidden rounded-[18px] bg-muted ring-1 ring-foreground/[0.06] group-focus-visible:ring-4 group-focus-visible:ring-ring/40",
        selected && "ring-2 ring-foreground",
      )}
    >
      {covers.map((src, i) => (
        // eslint-disable-next-line @next/next/no-img-element -- our own storage URL
        <img
          key={i}
          src={thumb(src, 256)}
          alt=""
          loading="lazy"
          decoding="async"
          className={cn(
            "size-full min-h-0 object-cover",
            covers.length === 1 && "col-span-2 row-span-2",
            covers.length === 2 && "row-span-2",
            covers.length === 3 && i === 0 && "row-span-2",
          )}
        />
      ))}
      {!covers.length && (
        <span className="col-span-2 row-span-2 flex items-center justify-center text-muted-foreground">
          <HugeiconsIcon icon={Folder01Icon} strokeWidth={1.75} className="size-7" />
        </span>
      )}
      {f.video_count > 0 && (
        <span className="absolute right-2 bottom-2 rounded-full bg-black/45 px-2.5 py-1 text-xs leading-none font-semibold text-white tabular-nums backdrop-blur-md">
          {f.video_count}
        </span>
      )}
    </span>
  );
}
