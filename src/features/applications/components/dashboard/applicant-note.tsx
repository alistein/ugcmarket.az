"use client";

import { useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useRef } from "react";
import { toast } from "sonner";
import { useT } from "@/components/dashboard/i18n";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { ApiClientError } from "@/lib/api-client";
import { BRAND_NOTE_MAX } from "@/schemas";
import { type BrandApplication, useUpdateApplicationReview } from "../../hooks";

/**
 * The team's note in the applicant's sheet: always a field, saved on leaving it or closing the sheet. Key it by the application.
 * The mutation is its own: leaving the field by pressing a decision button must not disable that button in
 * the middle of the click.
 */
export function NoteField({ application: a }: { application: Pick<BrandApplication, "id" | "brand_note"> }) {
  const { t } = useT();
  const te = useTranslations();
  const { mutateAsync } = useUpdateApplicationReview();
  const draft = useRef(a.brand_note ?? "");
  const saved = useRef(a.brand_note ?? "");
  const save = () => {
    const next = draft.current.trim();
    const before = saved.current;
    if (next === before) return;
    saved.current = next;
    // A promise, not mutate's callbacks: those are dropped when the sheet closes before the answer.
    mutateAsync({ id: a.id, brand_note: next }).then(
      () => toast.success(t("applications.noteSaved")),
      (error: unknown) => {
        // Still unsaved: leaving the field again tries again.
        saved.current = before;
        const key = error instanceof ApiClientError ? error.message : "errors.unknown";
        toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
      },
    );
  };
  // Escape closes the sheet with the cursor still in the field, and the field goes without a blur.
  const saveOnClose = useEffectEvent(save);
  useEffect(() => () => saveOnClose(), []);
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
        // The caret goes to the end: a note is continued more often than rewritten.
        onFocus={(e) => e.target.setSelectionRange(e.target.value.length, e.target.value.length)}
        onChange={(e) => {
          draft.current = e.target.value;
        }}
        onBlur={save}
      />
    </div>
  );
}
