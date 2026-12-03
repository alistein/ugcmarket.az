"use client";

import { Alert02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { PublicHeader } from "@/components/shared/public-header";
import { Button } from "@/components/ui/button";
import { useCreatorDirectory } from "../hooks";
import { CreatorCard, CreatorCardSkeleton } from "./creator-card";

/**
 * /creators: every approved creator with a photo, in the landing's cards (founders, 2026-12-03).
 * Public, no search or filters yet (catalog/search stays out of the MVP); "Daha çox göstər" loads
 * the next 24.
 */
export function CreatorDirectoryView() {
  const t = useTranslations("creatorsPage");
  const q = useCreatorDirectory();
  const items = q.data?.pages.flatMap((p) => p.items) ?? [];

  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <PublicHeader className="mx-auto flex w-full max-w-7xl items-center gap-2 px-4 py-4" />
      <main className="mx-auto w-full max-w-6xl flex-1 px-4 pt-4 pb-28 sm:pb-16">
        <h1 className="text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl">{t("title")}</h1>
        <p className="mt-2 max-w-xl text-pretty text-muted-foreground">{t("sub")}</p>

        {q.isPending ? (
          <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
            {Array.from({ length: 6 }, (_, i) => (
              <li key={i}>
                <CreatorCardSkeleton />
              </li>
            ))}
          </ul>
        ) : q.isError ? (
          <div className="py-16 text-center">
            <p className="flex items-center justify-center gap-2 text-destructive">
              <HugeiconsIcon icon={Alert02Icon} strokeWidth={2} className="size-4" />
              {t("error")}
            </p>
            <Button variant="outline" className="mt-4" onClick={() => q.refetch()}>
              {t("retry")}
            </Button>
          </div>
        ) : items.length === 0 ? (
          <div className="mx-auto max-w-sm py-16 text-center">
            <p className="text-lg font-semibold tracking-[-0.02em]">{t("emptyTitle")}</p>
            <p className="mt-1.5 text-muted-foreground">{t("emptyBody")}</p>
          </div>
        ) : (
          <>
            <ul className="mt-8 grid gap-5 sm:grid-cols-2 lg:grid-cols-3">
              {items.map((c, i) => (
                <li key={c.id} className="min-w-0">
                  <CreatorCard creator={c} index={i} />
                </li>
              ))}
            </ul>
            {q.hasNextPage && (
              <div className="mt-10 flex justify-center">
                <Button
                  variant="outline"
                  size="lg"
                  className="rounded-full px-6"
                  onClick={() => q.fetchNextPage()}
                  disabled={q.isFetchingNextPage}
                >
                  {t("more")}
                </Button>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}
