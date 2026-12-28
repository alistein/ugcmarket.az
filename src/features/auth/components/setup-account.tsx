"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { useChangeRole, useMe } from "@/features/me/hooks";
import { ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { useSignOut } from "../hooks";

/**
 * Setup screens, before a profile exists: which account this is. Someone signed in to an empty second
 * account otherwise thinks their profile is gone. Also the way out of a wrong role, while nothing hangs
 * on it (change_my_role() decides).
 */
export function SetupAccount({ className }: { className?: string }) {
  const t = useTranslations("auth.setupAccount");
  const tr = useTranslations();
  const { data: me } = useMe();
  const signOut = useSignOut();
  const changeRole = useChangeRole();
  if (!me) return null;

  const busy = signOut.isPending || changeRole.isPending || changeRole.isSuccess;
  const other = me.role === "creator" ? "brand" : me.role === "brand" ? "creator" : null;
  const link = "h-auto p-0 max-md:min-h-11";

  return (
    <div className={cn("grid gap-1 text-sm text-muted-foreground", className)}>
      <p className="flex flex-wrap items-center gap-x-2">
        {me.email && <span className="[overflow-wrap:anywhere]">{t("signedInAs", { email: me.email })}</span>}
        <span>{t("haveProfile")}</span>
        <Button
          type="button"
          variant="link"
          size="sm"
          className={link}
          disabled={busy}
          onClick={() => signOut.mutate()}
        >
          {t("otherAccount")}
        </Button>
      </p>
      {other && (
        <p className="flex flex-wrap items-center gap-x-2">
          <span>{t(`${other}.question`)}</span>
          <Button
            type="button"
            variant="link"
            size="sm"
            className={link}
            disabled={busy}
            onClick={() =>
              changeRole.mutate(other, {
                onError: (e) => {
                  const key = e instanceof ApiClientError ? e.message : "errors.unknown";
                  toast.error(tr.has(key as never) ? tr(key as never) : tr("errors.unknown"));
                },
              })
            }
          >
            {t(`${other}.action`)}
          </Button>
        </p>
      )}
    </div>
  );
}
