"use client";

import { InstagramIcon, Loading03Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useId } from "react";
import { Avatar, AvatarImage } from "@/components/ui/avatar";
import { Switch } from "@/components/ui/switch";
import { thumb } from "@/lib/image";
import { cn } from "@/lib/utils";

/**
 * Last sign-up step: what we found on the creator's Instagram for the fields they left empty.
 * Only shows rows for empty fields (follows the form live). The server does the actual fill,
 * from its own lookup, and again only where the field is still empty.
 */
export function InstagramPrefill({
  loading,
  avatarUrl,
  bio,
  checked,
  onCheckedChange,
}: {
  loading: boolean;
  /** Already null when the form has an avatar (nothing to offer). */
  avatarUrl: string | null;
  bio: string | null;
  checked: boolean;
  onCheckedChange: (v: boolean) => void;
}) {
  const t = useTranslations("creator.setup.instagram");
  const id = useId();

  if (loading)
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground" role="status">
        <HugeiconsIcon icon={Loading03Icon} strokeWidth={2} className="size-4 animate-spin" />
        {t("loading")}
      </p>
    );
  if (!avatarUrl && !bio) return null;

  return (
    <section aria-labelledby={`${id}-title`} className="grid gap-4">
      <div>
        <h2 id={`${id}-title`} className="flex items-center gap-2 font-semibold tracking-[-0.01em]">
          <HugeiconsIcon icon={InstagramIcon} strokeWidth={2} className="size-4.5" />
          {t("title")}
        </h2>
        <p className="mt-1 text-sm text-muted-foreground">{t("hint")}</p>
      </div>

      <div
        className={cn(
          "flex min-w-0 items-start gap-3 transition-opacity duration-150",
          !checked && "opacity-50",
        )}
      >
        {avatarUrl && (
          <Avatar className="size-14">
            <AvatarImage src={thumb(avatarUrl, 256)} alt="" />
          </Avatar>
        )}
        {bio && (
          <p className="line-clamp-5 min-w-0 text-sm leading-relaxed [overflow-wrap:anywhere] whitespace-pre-line">
            {bio}
          </p>
        )}
      </div>

      <label className="flex w-fit cursor-pointer items-center gap-3 text-sm font-medium">
        <Switch checked={checked} onCheckedChange={onCheckedChange} />
        {t("add")}
      </label>
    </section>
  );
}
