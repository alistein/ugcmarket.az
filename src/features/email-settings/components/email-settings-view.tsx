"use client";

import { useTranslations } from "next-intl";
import { toast } from "sonner";
import { useT } from "@/components/dashboard/i18n";
import { LanguageSwitch } from "@/components/dashboard/language-switch";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { EmailPrefsFields } from "@/features/brands/components/email-prefs-fields";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { CREATOR_SWITCHES, type CreatorNotificationPrefs, type CreatorSwitch } from "@/schemas";
import { useEmailSettings, useRotateEmailToken, useUpdateEmailSettings } from "../hooks";

/** Each creator switch's label key under `settings.` (its hint is the same key + "Hint"). */
const SWITCH_COPY = {
  application_results: "notifyApplicationResults",
  chat_messages: "notifyChatMessages",
  brand_interest: "notifyBrandInterest",
  weekly_digest: "notifyWeeklyDigest",
} as const satisfies Record<CreatorSwitch, string>;

/**
 * /email-settings/<token> (spec "Brand e-mail preferences", D10–D12): one person's e-mail settings,
 * opened from the link in a brand e-mail or a creator's result e-mail, without signing in. Shows the masked e-mail and the settings,
 * nothing about the brand. Outside the dashboard shell, with its look (like the invite screen).
 */
export function EmailSettingsView({ token }: { token: string }) {
  const { t } = useT();
  const te = useTranslations();
  const router = useRouter();
  const view = useEmailSettings(token);
  const save = useUpdateEmailSettings(token);
  const rotate = useRotateEmailToken(token);
  const creator = view.data?.audience === "creator";
  // A switch the answer leaves out has no column in the database yet.
  const prefs = view.data?.prefs;
  const shown = CREATOR_SWITCHES.filter((k) => prefs && (prefs as CreatorNotificationPrefs)[k] !== undefined);
  const notify = (e: unknown) => {
    const key = e instanceof ApiClientError ? e.message : "errors.unknown";
    toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
  };

  return (
    <div className="dashboard flex min-h-dvh flex-col bg-canvas pr-[env(safe-area-inset-right,0px)] pl-[env(safe-area-inset-left,0px)] text-foreground">
      <div className="flex justify-end p-4 pt-[max(1rem,env(safe-area-inset-top,0px))]">
        <LanguageSwitch />
      </div>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="flex w-full max-w-[440px] flex-col gap-6">
          <Logo />
          <div className="flex flex-col gap-5 rounded-[22px] bg-card px-6 pt-6 pb-6 shadow-card">
            {view.isError ? (
              <div className="flex content-in flex-col gap-4">
                <h1 className="m-0 text-xl leading-tight font-semibold tracking-[-0.02em] text-balance">
                  {view.error instanceof ApiClientError && view.error.status === 404
                    ? t("emailSettings.notFound")
                    : te("errors.unknown")}
                </h1>
                <Button
                  size="lg"
                  variant="outline"
                  className="w-full max-md:h-11"
                  nativeButton={false}
                  render={<Link href="/brand/settings" />}
                >
                  {t("emailSettings.toPanel")}
                </Button>
              </div>
            ) : (
              <>
                <div className="flex flex-col gap-1.5">
                  <h1 className="m-0 text-xl leading-tight font-semibold tracking-[-0.02em] text-balance">
                    {t("settings.notifications")}
                  </h1>
                  {view.data ? (
                    <p className="m-0 content-in [overflow-wrap:anywhere] text-muted-foreground">
                      {t("emailSettings.for", { email: view.data.email })}
                    </p>
                  ) : (
                    <Skeleton className="h-4 w-40 rounded-full" aria-hidden="true" />
                  )}
                </div>
                {view.data?.audience === "creator" ? (
                  <div className="flex flex-col">
                    {shown.map((k) => (
                      <label
                        key={k}
                        className="flex min-h-11 cursor-pointer items-center justify-between gap-4 py-1.5"
                      >
                        <span className="flex min-w-0 flex-col">
                          <span id={`notify-${k}`}>{t(`settings.${SWITCH_COPY[k]}`)}</span>
                          <span className="text-xs text-muted-foreground">
                            {t(`settings.${SWITCH_COPY[k]}Hint`)}
                          </span>
                        </span>
                        <Switch
                          aria-labelledby={`notify-${k}`}
                          className="data-checked:bg-foreground"
                          checked={view.data?.audience === "creator" && !!view.data.prefs[k]}
                          onCheckedChange={(on) => save.mutate({ [k]: on }, { onError: notify })}
                        />
                      </label>
                    ))}
                  </div>
                ) : (
                  <EmailPrefsFields
                    prefs={view.data?.prefs}
                    onChange={(change) => save.mutate(change, { onError: notify })}
                  />
                )}
                <div className="flex flex-col gap-2.5">
                  <Button
                    size="lg"
                    variant="outline"
                    className="w-full max-md:h-11"
                    nativeButton={false}
                    render={<Link href={creator ? "/me/applications" : "/brand/settings"} />}
                  >
                    {creator ? t("emailSettings.toApplications") : t("emailSettings.toPanel")}
                  </Button>
                  <Button
                    variant="ghost"
                    className="w-full text-muted-foreground max-md:h-11"
                    disabled={!view.data || rotate.isPending}
                    onClick={() =>
                      rotate.mutate(undefined, {
                        onSuccess: ({ token: next }) => {
                          toast.success(t("emailSettings.newLinkDone"));
                          router.replace(`/email-settings/${next}`);
                        },
                        onError: notify,
                      })
                    }
                  >
                    {t("emailSettings.newLink")}
                  </Button>
                </div>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}
