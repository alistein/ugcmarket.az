"use client";

import { BookmarkIcon as BookmarkBoldIcon } from "@solar-icons/react/bold/bookmark";
import { BookmarkIcon } from "@solar-icons/react/linear/bookmark";
import { NotesIcon } from "@solar-icons/react/linear/notes";
import { useT } from "@/components/dashboard/i18n";
import { Button } from "@/components/ui/button";

/**
 * Keeps a creator for later without answering them (founders, 2026-12-24): the team discusses first. On a
 * row it opens `ShortlistDialog`; in the sheet, where the note is right below, it switches at once. The
 * creator is never told. On a row it is called "Qeyd" (founders, 2026-12-24): the note is what brands look for.
 */
export function ShortlistButton({
  shortlisted,
  asNote = false,
  disabled,
  className,
  onClick,
}: {
  shortlisted: boolean;
  /** On a row: named after the note it asks for. */
  asNote?: boolean;
  disabled: boolean;
  className?: string;
  onClick: () => void;
}) {
  const { t } = useT();
  const Icon = shortlisted ? BookmarkBoldIcon : asNote ? NotesIcon : BookmarkIcon;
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
      {t(
        shortlisted
          ? "applications.status.shortlisted"
          : asNote
            ? "applications.action.note"
            : "applications.action.shortlist",
      )}
    </Button>
  );
}
