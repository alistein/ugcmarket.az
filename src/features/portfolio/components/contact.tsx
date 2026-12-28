"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { CreatorContactsDialog } from "@/features/creators/components/creator-contacts-dialog";
import { useMe } from "@/features/me/hooks";
import { Link } from "@/i18n/navigation";
import { portfolioPath } from "@/lib/portfolio";
import { cn } from "@/lib/utils";
import type { PortfolioCreator } from "@/schemas";
import { ownsPage } from "../hooks";

/**
 * "Əlaqə saxla", the page's one main action. A brand gets the contacts (only of creators who applied to
 * its listings; otherwise the dialog invites it to post one). A visitor signs up as a brand first and
 * comes back here. Creators don't hire each other: nothing for them. The owner looking at the page as a
 * brand sees the button too, and it only says what it is for.
 */
export function ContactButton({
  creator: c,
  folder,
  label,
  className,
}: {
  creator: Pick<PortfolioCreator, "handle" | "display_name">;
  /** Come back to this folder after signing up. */
  folder?: string;
  label?: string;
  className?: string;
}) {
  const t = useTranslations("portfolio");
  const locale = useLocale();
  const { data: me } = useMe();
  const [open, setOpen] = useState(false);
  const cls = cn("text-[15px] font-semibold", className);
  if (ownsPage(me, c.handle))
    return (
      <Button className={cls} onClick={() => toast(t("owner.contactPreview"), { id: "contact-preview" })}>
        {label ?? t("contact")}
      </Button>
    );
  if (me?.role === "creator") return null;
  if (me?.role !== "brand")
    return (
      <Button
        className={cls}
        nativeButton={false}
        render={
          <Link
            href={{
              pathname: "/signup",
              query: { role: "brand", next: `/${locale}${portfolioPath(c.handle, folder)}` },
            }}
          />
        }
      >
        {label ?? t("contact")}
      </Button>
    );
  return (
    <>
      <Button className={cls} onClick={() => setOpen(true)}>
        {label ?? t("contact")}
      </Button>
      <CreatorContactsDialog handle={c.handle} name={c.display_name} open={open} onOpenChange={setOpen} />
    </>
  );
}
