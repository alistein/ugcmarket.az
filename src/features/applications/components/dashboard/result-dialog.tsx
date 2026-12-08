"use client";

import { useState } from "react";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { useT } from "@/components/dashboard/i18n";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { DECLINE_NOTE_MAX, DECLINE_REASONS, type DeclineReason } from "@/schemas";

export type ResultChoice =
  { result: "accepted" } | { result: "declined"; reason: DeclineReason; note: string };

/**
 * Accepting or declining tells the creator by e-mail (spec "Application results for creators", D3, D4):
 * the dialog says so before anything is saved. Declining asks for a reason and an optional note to the
 * creator (the team's own note stays private). `count`: how many applications (bulk decline).
 */
export function ResultDialog({
  mode,
  count = 1,
  onClose,
  onConfirm,
}: {
  /** null: closed. */
  mode: "accepted" | "declined" | null;
  count?: number;
  onClose: () => void;
  onConfirm: (choice: ResultChoice) => Promise<unknown>;
}) {
  const { t } = useT();
  const [reason, setReason] = useState<DeclineReason | null>(null);
  const [note, setNote] = useState("");
  const many = count > 1;
  // Every opening starts with an empty reason and note.
  const close = () => {
    setReason(null);
    setNote("");
    onClose();
  };
  const reasons = DECLINE_REASONS.map((r) => ({ value: r, label: t(`applications.result.reasons.${r}`) }));

  return (
    <>
      <ConfirmDialog
        open={mode === "accepted"}
        onOpenChange={(o) => !o && close()}
        title={t("applications.result.acceptTitle")}
        confirmLabel={t("applications.result.confirmAccept")}
        onConfirm={() => onConfirm({ result: "accepted" })}
      >
        <p className="m-0 text-muted-foreground">{t("applications.result.acceptBody")}</p>
      </ConfirmDialog>
      <ConfirmDialog
        open={mode === "declined"}
        onOpenChange={(o) => !o && close()}
        title={
          many ? t("applications.result.declineTitleMany", { count }) : t("applications.result.declineTitle")
        }
        confirmLabel={t("applications.result.confirmDecline")}
        destructive
        disabled={!reason}
        onConfirm={() =>
          reason ? onConfirm({ result: "declined", reason, note: note.trim() }) : Promise.resolve()
        }
      >
        <div className="flex flex-col gap-1.5">
          <Label id="decline-reason">{t("applications.result.reason")}</Label>
          <Select items={reasons} value={reason} onValueChange={(v) => setReason(v as DeclineReason | null)}>
            <SelectTrigger aria-labelledby="decline-reason" className="w-full max-md:h-11">
              <SelectValue placeholder={t("applications.result.reasonPh")} />
            </SelectTrigger>
            <SelectContent>
              {reasons.map((r) => (
                <SelectItem key={r.value} value={r.value}>
                  {r.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>
        <div className="flex flex-col gap-1.5">
          <Label htmlFor="decline-note">{t("applications.result.note")}</Label>
          <Textarea
            id="decline-note"
            value={note}
            maxLength={DECLINE_NOTE_MAX}
            rows={3}
            onChange={(e) => setNote(e.target.value)}
          />
        </div>
        <p className="m-0 text-muted-foreground">
          {many ? t("applications.result.declineBodyMany") : t("applications.result.declineBody")}
        </p>
      </ConfirmDialog>
    </>
  );
}
