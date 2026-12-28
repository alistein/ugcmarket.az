"use client";

import { useRef, useState } from "react";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { useT } from "@/components/dashboard/i18n";
import { Label } from "@/components/ui/label";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { BRAND_NOTE_MAX } from "@/schemas";
import type { BrandApplication } from "../../hooks";

export type ShortlistChoice = { shortlisted: true; note: string | null } | { shortlisted: false };

/**
 * Keeping a creator for later from a row of the inbox (founders, 2026-12-24): with a note for the team, or
 * without one (the switch). Opened again on a creator already kept, it edits the note or takes them off;
 * taking them off leaves the note alone. The creator is told about none of it.
 */
export function ShortlistDialog({
  application: a,
  onClose,
  onConfirm,
}: {
  /** undefined: closed. */
  application: BrandApplication | undefined;
  onClose: () => void;
  onConfirm: (a: BrandApplication, choice: ShortlistChoice) => Promise<unknown>;
}) {
  const { t } = useT();
  const open = !!a;
  const noteRef = useRef<HTMLTextAreaElement>(null);
  const [removing, setRemoving] = useState(false);
  // Every opening starts from the application as it is; kept while the dialog closes.
  const [wasOpen, setWasOpen] = useState(false);
  const [form, setForm] = useState({ name: "", kept: false, withNote: true, note: "" });
  if (open !== wasOpen) {
    setWasOpen(open);
    if (a) {
      const kept = a.brand_status === "shortlisted";
      setForm({
        name: a.creator?.display_name || "–",
        kept,
        withNote: !kept || !!a.brand_note,
        note: a.brand_note ?? "",
      });
    }
  }

  return (
    <ConfirmDialog
      open={open}
      onOpenChange={(o) => !o && !removing && onClose()}
      title={t(form.kept ? "applications.status.shortlisted" : "applications.action.shortlist")}
      confirmLabel={t("applications.shortlistSave")}
      initialFocus={form.withNote ? noteRef : undefined}
      disabled={removing}
      onConfirm={() =>
        a
          ? onConfirm(a, { shortlisted: true, note: (form.withNote && form.note.trim()) || null })
          : Promise.resolve()
      }
    >
      <p className="m-0 font-medium [overflow-wrap:anywhere]">{form.name}</p>
      <div className="flex flex-col gap-3">
        <div className="flex items-center justify-between gap-4">
          <Label htmlFor="shortlist-with-note" className="flex-1 cursor-pointer">
            {t("applications.noteSwitch")}
          </Label>
          <Switch
            id="shortlist-with-note"
            checked={form.withNote}
            onCheckedChange={(withNote) => setForm((f) => ({ ...f, withNote }))}
          />
        </div>
        {form.withNote && (
          <Textarea
            ref={noteRef}
            aria-label={t("applications.note")}
            rows={3}
            className="min-h-24"
            placeholder={t("applications.notePh")}
            maxLength={BRAND_NOTE_MAX}
            value={form.note}
            onChange={(e) => {
              const note = e.target.value;
              setForm((f) => ({ ...f, note }));
            }}
          />
        )}
      </div>
      {form.kept && (
        <button
          type="button"
          disabled={removing}
          onClick={async () => {
            if (!a) return;
            setRemoving(true);
            try {
              await onConfirm(a, { shortlisted: false });
              onClose();
            } catch {
              // The caller showed the error; the dialog stays open.
            } finally {
              setRemoving(false);
            }
          }}
          className="-my-1.5 inline-flex min-h-9 press items-center self-start text-[13px] font-medium text-destructive hover:underline disabled:opacity-50 max-md:min-h-11"
        >
          {t("applications.action.unshortlist")}
        </button>
      )}
    </ConfirmDialog>
  );
}
