"use client";

import { NotesIcon } from "@solar-icons/react/linear/notes";
import { useTranslations } from "next-intl";
import { useRef, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/components/dashboard/i18n";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/lib/api-client";
import { BRAND_NOTE_MAX } from "@/schemas";
import { type BrandApplication, useUpdateApplicationReview } from "../../hooks";

type Noted = Pick<BrandApplication, "id" | "brand_note">;

/**
 * Saves the team's note. A mutation of its own: leaving the field by pressing a decision button must not
 * disable that button in the middle of the click.
 */
function useSaveNote(a: Noted) {
  const { t } = useT();
  const te = useTranslations();
  const review = useUpdateApplicationReview();
  const save = (text: string, onSaved?: () => void) => {
    const next = text.trim();
    if (next === (a.brand_note ?? "")) return onSaved?.();
    review.mutate(
      { id: a.id, brand_note: next },
      {
        onSuccess: () => {
          toast.success(t("applications.noteSaved"));
          onSaved?.();
        },
        onError: (e) => {
          const key = e instanceof ApiClientError ? e.message : "errors.unknown";
          toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
        },
      },
    );
  };
  return { save, saving: review.isPending };
}

/** The note in the applicant's sheet: always a field, saved on leaving it. Key it by the application. */
export function NoteField({ application: a }: { application: Noted }) {
  const { t } = useT();
  const { save } = useSaveNote(a);
  return (
    <div className="flex flex-col gap-2">
      <Label htmlFor="applicant-note">{t("applications.note")}</Label>
      <Textarea
        id="applicant-note"
        rows={3}
        className="min-h-24"
        placeholder={t("applications.notePh")}
        maxLength={BRAND_NOTE_MAX}
        defaultValue={a.brand_note ?? ""}
        onBlur={(e) => save(e.target.value)}
      />
    </div>
  );
}

/**
 * The note on a row of the inbox (founders, 2026-12-24): its first two lines, or the way to write one.
 * A click turns it into a field in place; leaving it saves, Escape drops the change.
 */
export function RowNote({ application: a }: { application: Noted }) {
  const { t } = useT();
  const { save, saving } = useSaveNote(a);
  const [editing, setEditing] = useState(false);
  // Escape removes the focused field, and that can blur it too: that blur must not save.
  const cancelled = useRef(false);
  return (
    // Its own control: a click or a key here never opens the row.
    <div
      className="max-w-[640px]"
      onClick={(e) => e.stopPropagation()}
      onKeyDown={(e) => e.stopPropagation()}
    >
      {editing ? (
        <Textarea
          autoFocus
          rows={2}
          className="min-h-16 cursor-text"
          aria-label={t("applications.note")}
          placeholder={t("applications.notePh")}
          maxLength={BRAND_NOTE_MAX}
          defaultValue={a.brand_note ?? ""}
          readOnly={saving}
          // The caret goes to the end: the note is continued more often than rewritten.
          onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
          onBlur={(e) => {
            if (!cancelled.current && !saving) save(e.target.value, () => setEditing(false));
          }}
          onKeyDown={(e) => {
            if (e.key !== "Escape" || saving) return;
            cancelled.current = true;
            setEditing(false);
          }}
        />
      ) : (
        <button
          type="button"
          title={t("applications.note")}
          onClick={() => {
            cancelled.current = false;
            setEditing(true);
          }}
          className="-mx-1.5 -my-1 flex max-w-full items-start gap-1.5 rounded-[8px] px-1.5 py-1 text-left text-[13px] outline-none hover:bg-muted focus-visible:ring-2 focus-visible:ring-ring"
        >
          <NotesIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-muted-foreground" />
          {a.brand_note ? (
            <span className="line-clamp-2 min-w-0 [overflow-wrap:anywhere] whitespace-pre-line">
              {a.brand_note}
            </span>
          ) : (
            <span className="text-muted-foreground">{t("applications.noteAdd")}</span>
          )}
        </button>
      )}
    </div>
  );
}
