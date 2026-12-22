"use client";

import { useTranslations } from "next-intl";
import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { Switch } from "@/components/ui/switch";
import { useIsPhone } from "@/lib/use-is-phone";
import { CHAT_REPORT_REASONS, type ChatReportInput } from "@/schemas/chat";

export type ReportInput = ChatReportInput;

/** Reporting a chat, and closing it at the same time if asked. A bottom sheet on phones, a modal from 768px. */
export function ReportDialog({
  open,
  onOpenChange,
  onSubmit,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onSubmit: (input: ReportInput) => void;
}) {
  const t = useTranslations("chat.report");
  const phone = useIsPhone();
  // Mounts with the popup, so every opening starts from the first reason.
  const form = (
    <ReportForm
      onSubmit={(input) => {
        onSubmit(input);
        onOpenChange(false);
      }}
    />
  );
  if (phone)
    return (
      <Sheet open={open} onOpenChange={onOpenChange}>
        <SheetContent side="bottom">
          <SheetHeader className="pb-2">
            <SheetTitle className="text-lg font-semibold">{t("title")}</SheetTitle>
          </SheetHeader>
          <div className="px-6 pb-6">{form}</div>
        </SheetContent>
      </Sheet>
    );
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="gap-4 sm:max-w-md">
        <DialogHeader>
          <DialogTitle>{t("title")}</DialogTitle>
        </DialogHeader>
        {form}
      </DialogContent>
    </Dialog>
  );
}

function ReportForm({ onSubmit }: { onSubmit: (input: ReportInput) => void }) {
  const t = useTranslations("chat.report");
  const [reason, setReason] = useState<ReportInput["reason"]>("abuse");
  const [block, setBlock] = useState(false);
  return (
    <form
      className="flex flex-col gap-3"
      onSubmit={(e) => {
        e.preventDefault();
        onSubmit({ reason, block });
      }}
    >
      <fieldset className="m-0 flex flex-col border-0 p-0">
        <legend className="sr-only">{t("reason")}</legend>
        {CHAT_REPORT_REASONS.map((r) => (
          <label key={r} className="flex min-h-11 cursor-pointer items-center gap-3 text-base md:text-sm">
            <input
              type="radio"
              name="reason"
              value={r}
              checked={reason === r}
              onChange={() => setReason(r)}
              className="size-5 shrink-0 accent-foreground"
            />
            {t(`reasons.${r}`)}
          </label>
        ))}
      </fieldset>
      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 border-t border-border pt-3 text-base md:text-sm">
        <span id="report-block">{t("block")}</span>
        <Switch aria-labelledby="report-block" checked={block} onCheckedChange={setBlock} />
      </label>
      <p className="m-0 text-[13px] text-muted-foreground">{t("body")}</p>
      <Button type="submit" className="w-full">
        {t("submit")}
      </Button>
    </form>
  );
}
