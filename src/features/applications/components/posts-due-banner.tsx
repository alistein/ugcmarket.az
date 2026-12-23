"use client";

import { ArrowRight02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { PROMO_BUTTON, PromoBanner } from "@/components/shared/promo-banner";
import { Button } from "@/components/ui/button";
import type { MyApplication } from "../hooks";
import { VideoLinkDialog } from "./accepted-application";

/** Accepted applications still without the post's link (one link per application). */
export const postsDue = (list: readonly MyApplication[]) =>
  list.filter((a) => a.result === "accepted" && !a.post);

/**
 * Reminds the creator how many posts brands are waiting for (founders, 2026-12-23). One left: the button
 * asks for its link right here; several: it shows the accepted ones, each with its own button.
 */
export function PostsDueBanner({
  applications,
  hidden,
  onShowAll,
}: {
  applications: readonly MyApplication[];
  /** Only the card goes; the dialog stays to play its closing. */
  hidden: boolean;
  onShowAll: () => void;
}) {
  const t = useTranslations("myApplications.due");
  const due = postsDue(applications);
  const [linking, setLinking] = useState<{ id: string; open: boolean } | null>(null);
  const only = due.length === 1 ? due[0] : undefined;
  return (
    <>
      {due.length > 0 && !hidden && (
        <PromoBanner
          id="posts-due"
          count={due.length}
          title={t("title", { count: due.length })}
          note={t("note")}
          className="shadow-soft"
          action={
            <Button
              className={PROMO_BUTTON}
              onClick={() => (only ? setLinking({ id: only.id, open: true }) : onShowAll())}
            >
              {t(only ? "add" : "showAll")}
              <HugeiconsIcon
                icon={ArrowRight02Icon}
                strokeWidth={2}
                aria-hidden="true"
                data-icon="inline-end"
              />
            </Button>
          }
        />
      )}
      {linking && (
        <VideoLinkDialog
          open={linking.open}
          onOpenChange={(open) => setLinking({ ...linking, open })}
          applicationId={linking.id}
          current=""
        />
      )}
    </>
  );
}
