"use client";

import { useTranslations } from "next-intl";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { Sheet, SheetContent, SheetHeader, SheetTitle } from "@/components/ui/sheet";
import { useIsPhone } from "@/lib/use-is-phone";
import type { ChatSide } from "../types";

const INSTALL_STEPS = ["share", "add", "open"] as const;

/**
 * Asked after a sent message: that is when somebody waits for an answer (chat spec, D10). An iPhone gives
 * notifications only to a site on its Home Screen, so there it shows how to put it there.
 */
export function PushPrompt({
  open,
  onAllow,
  onLater,
  side = "creator",
  mode = "prompt",
}: {
  open: boolean;
  onAllow: () => void;
  onLater: () => void;
  /** Who is asked: a creator waits for the brand, a brand for the creator. */
  side?: ChatSide;
  mode?: "prompt" | "ios-install";
}) {
  const t = useTranslations("chat.push");
  const phone = useIsPhone();
  const install = mode === "ios-install";
  const title = t(install ? "install.title" : side === "brand" ? "titleBrand" : "title");
  const body = install ? (
    <div className="flex flex-col gap-4">
      <ol className="m-0 flex list-decimal flex-col gap-2 pl-5 text-base text-pretty text-muted-foreground marker:font-semibold marker:text-foreground md:text-sm">
        {INSTALL_STEPS.map((step) => (
          <li key={step} className="pl-1">
            {t(`install.${step}`)}
          </li>
        ))}
      </ol>
      <Button onClick={onLater}>{t("install.done")}</Button>
    </div>
  ) : (
    <div className="flex flex-col gap-2">
      <p className="m-0 pb-2 text-base text-pretty text-muted-foreground md:text-sm">
        {t(side === "brand" ? "bodyBrand" : "body")}
      </p>
      <Button onClick={onAllow}>{t("allow")}</Button>
      <Button variant="ghost" onClick={onLater}>
        {t("later")}
      </Button>
    </div>
  );
  const change = (next: boolean) => !next && onLater();
  if (phone)
    return (
      <Sheet open={open} onOpenChange={change}>
        <SheetContent side="bottom" showCloseButton={false}>
          <SheetHeader className="pb-2">
            <SheetTitle className="text-lg font-semibold">{title}</SheetTitle>
          </SheetHeader>
          <div className="px-6 pb-6">{body}</div>
        </SheetContent>
      </Sheet>
    );
  return (
    <Dialog open={open} onOpenChange={change}>
      <DialogContent className="gap-3 sm:max-w-md" showCloseButton={false}>
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
        </DialogHeader>
        {body}
      </DialogContent>
    </Dialog>
  );
}
