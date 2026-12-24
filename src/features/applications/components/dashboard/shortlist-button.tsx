"use client";

import { BookmarkIcon as BookmarkBoldIcon } from "@solar-icons/react/bold/bookmark";
import { BookmarkIcon } from "@solar-icons/react/linear/bookmark";
import { useT } from "@/components/dashboard/i18n";
import { Button } from "@/components/ui/button";

/**
 * Keeps a creator for later without answering them (founders, 2026-12-24): the team discusses first. On a
 * row it opens `ShortlistDialog`; in the sheet, where the note is right below, it switches at once. The
 * creator is never told.
 */
export function ShortlistButton({
  shortlisted,
  disabled,
  className,
  onClick,
}: {
  shortlisted: boolean;
  disabled: boolean;
  className?: string;
  onClick: () => void;
}) {
  const { t } = useT();
  const Icon = shortlisted ? BookmarkBoldIcon : BookmarkIcon;
  return (
    <Button
      variant="outline"
      size="dash"
      className={className}
      disabled={disabled}
      title={t(shortlisted ? "applications.action.unshortlist" : "applications.action.shortlist")}
      onClick={onClick}
    >
      <Icon aria-hidden="true" className="size-[18px]" />
      {t(shortlisted ? "applications.status.shortlisted" : "applications.action.select")}
    </Button>
  );
}
