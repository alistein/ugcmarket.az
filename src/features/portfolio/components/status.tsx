"use client";

import { useTranslations } from "next-intl";
import { LoadingState } from "@/components/shared/loading-state";
import { PublicHeader } from "@/components/shared/public-header";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Link } from "@/i18n/navigation";
import { portfolioPath } from "@/lib/portfolio";
import { cn } from "@/lib/utils";
import { PAGE } from "./nav";

/** The same columns as the page that is loading. */
export function PortfolioSkeleton({ folder }: { folder?: boolean }) {
  const tiles = (n: number, wide?: boolean) => (
    <div
      className={cn(
        "-mx-5 grid grid-cols-2 gap-0.5 sm:mx-0 sm:grid-cols-3 sm:gap-4",
        wide ? "lg:grid-cols-4 xl:grid-cols-5" : "xl:grid-cols-4",
      )}
    >
      {Array.from({ length: n }, (_, i) => (
        <Skeleton key={i} className="aspect-[3/4] rounded-none sm:rounded-2xl" />
      ))}
    </div>
  );
  if (folder)
    return (
      <LoadingState className={cn(PAGE, "grid min-h-dvh content-start gap-6 pt-21 lg:pt-32")}>
        <div className="mb-3 grid gap-4 lg:hidden">
          <div className="flex items-center gap-3.5">
            <Skeleton className="size-16 rounded-full" />
            <Skeleton className="h-10 w-48" />
          </div>
          <Skeleton className="h-12 rounded-full" />
        </div>
        <Skeleton className="h-14 w-96 max-w-full rounded-2xl" />
        <Skeleton className="mb-6 h-5 w-72 max-w-full" />
        {tiles(10, true)}
      </LoadingState>
    );
  return (
    <LoadingState
      className={cn(
        PAGE,
        "grid min-h-dvh grid-cols-1 content-start gap-x-12 gap-y-10 pt-24 lg:grid-cols-[20rem_minmax(0,1fr)] xl:gap-x-18",
      )}
    >
      <div className="grid content-start justify-items-center gap-4 lg:justify-items-start">
        <Skeleton className="size-24 rounded-full lg:size-28 short:size-20 shortest:size-16" />
        <Skeleton className="h-9 w-56" />
        <Skeleton className="h-4 w-36" />
        <Skeleton className="h-12 w-48" />
        <Skeleton className="h-16 w-full" />
        <Skeleton className="h-40 w-full rounded-[20px]" />
      </div>
      <div className="grid content-start gap-12">
        <Skeleton className="h-24 rounded-2xl" />
        {tiles(8)}
      </div>
    </LoadingState>
  );
}

/** No such creator or folder. A dead folder link still leads to the creator. */
export function PortfolioNotFound({ handle }: { handle?: string }) {
  const t = useTranslations();
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <PublicHeader />
      <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center justify-center px-4 py-16 text-center">
        <h1 className="text-2xl font-semibold tracking-[-0.03em]">
          {t(handle ? "errors.notFound.folder" : "errors.notFound.creator")}
        </h1>
        <p className="mt-2 text-muted-foreground">
          {t(handle ? "portfolio.folderPage.notFoundBody" : "creator.public.notFoundBody")}
        </p>
        <Button
          className="mt-6"
          variant="outline"
          nativeButton={false}
          render={<Link href={handle ? portfolioPath(handle) : "/"} />}
        >
          {t(handle ? "portfolio.folderPage.toPortfolio" : "creator.public.home")}
        </Button>
      </main>
    </div>
  );
}
