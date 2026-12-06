"use client";

import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { Card } from "@/components/dashboard/card";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { useT } from "@/components/dashboard/i18n";
import { LanguageSwitch } from "@/components/dashboard/language-switch";
import { PageHeader } from "@/components/dashboard/page-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { useDeleteAccount } from "@/features/auth/hooks";
import { useNotificationPrefs, useUpdateNotificationPrefs } from "@/features/brands/notification-hooks";
import { useRemoveMember, useTeam } from "@/features/team/hooks";
import { ApiClientError } from "@/lib/api-client";
import { BRAND_NOTIFICATIONS, type BrandNotification, PersonName } from "@/schemas";
import { useMe, useUpdateMyName } from "../hooks";

/**
 * /brand/settings (wiki decisions/brand-dashboard): the person, not the brand. Their name, e-mail and
 * language, their own e-mail notification switches and deleting their account. The brand itself is
 * edited (and deleted) on "Brend profili".
 */
export function SettingsPage() {
  const { t } = useT();
  const te = useTranslations();
  const { data: me, isPending } = useMe();
  const remove = useDeleteAccount();
  const leave = useRemoveMember();
  const [confirm, setConfirm] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const prefs = useNotificationPrefs();
  const savePrefs = useUpdateNotificationPrefs();
  const team = useTeam(!!me?.brand);
  // Only members (role) can leave; the brand itself is deleted on "Brend profili", by an owner.
  const member = me?.brand?.role === "member";
  // Deleting the account removes this person only. The brand goes too only if nobody else is in it.
  const alone = team.data ? team.data.members.length <= 1 : !me?.brand;
  const notify = (e: unknown) => {
    const key = e instanceof ApiClientError ? e.message : "errors.unknown";
    toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
  };
  const fail = (e: unknown) => {
    notify(e);
    throw e;
  };
  const brandName = me?.brand?.name;
  const person = me?.full_name || me?.email;

  return (
    <>
      <PageHeader title={t("nav.settings")} />

      <Card title={t("settings.account")}>
        <div className="flex flex-col">
          <Row label={t("settings.name")}>
            {isPending ? (
              <Skeleton className="h-4 w-44 rounded-full" />
            ) : (
              <NameField key={me?.full_name ?? ""} current={me?.full_name ?? ""} onError={notify} />
            )}
          </Row>
          <Row label={t("settings.email")}>
            {isPending ? (
              <Skeleton className="h-4 w-44 rounded-full" />
            ) : (
              <span className="content-in [overflow-wrap:anywhere]">{me?.email ?? "–"}</span>
            )}
          </Row>
          <Row label={t("common.language")}>
            <LanguageSwitch />
          </Row>
        </div>
      </Card>

      <Card
        title={t("settings.notifications")}
        titleId="notify-title"
        actions={
          prefs.data && (
            <label className="flex min-h-11 cursor-pointer items-center gap-3 text-muted-foreground">
              <span id="notify-all">{t("settings.notifyAll")}</span>
              <Switch
                aria-labelledby="notify-all"
                className="data-checked:bg-foreground"
                checked={BRAND_NOTIFICATIONS.some((n) => prefs.data[n])}
                onCheckedChange={(on) =>
                  savePrefs.mutate(Object.fromEntries(BRAND_NOTIFICATIONS.map((n) => [n, on])), {
                    onError: notify,
                  })
                }
              />
            </label>
          )
        }
      >
        {prefs.isError ? (
          <p role="alert" className="m-0 text-muted-foreground">
            {t("common.loadFailed")}
          </p>
        ) : (
          <div className="flex flex-col gap-4">
            {NOTIFICATION_GROUPS.map((group) => (
              <div key={group.title} role="group" aria-labelledby={`notify-${group.title}`}>
                <h3
                  id={`notify-${group.title}`}
                  className="m-0 pb-1 text-xs font-medium tracking-normal text-muted-foreground"
                >
                  {t(group.title)}
                </h3>
                {group.items.map((name) => (
                  // A label, so the whole row (44px) takes the tap, not only the switch.
                  <label
                    key={name}
                    className="flex min-h-11 cursor-pointer items-center justify-between gap-4 py-1.5 [&+&]:shadow-[inset_0_1px_0_var(--border)]"
                  >
                    <span className="flex min-w-0 flex-col">
                      <span id={`notify-${name}`}>{t(NOTIFICATION_LABEL[name])}</span>
                      {CAPPED.has(name) && (
                        <span className="text-xs text-muted-foreground">
                          {t("settings.notifyOncePerDay")}
                        </span>
                      )}
                    </span>
                    {prefs.data ? (
                      <Switch
                        aria-labelledby={`notify-${name}`}
                        className="data-checked:bg-foreground"
                        checked={prefs.data[name]}
                        onCheckedChange={(on) => savePrefs.mutate({ [name]: on }, { onError: notify })}
                      />
                    ) : (
                      <Skeleton className="h-6 w-10 shrink-0 rounded-full" />
                    )}
                  </label>
                ))}
              </div>
            ))}
          </div>
        )}
      </Card>

      {member && (
        <Card title={t("settings.team")}>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <span className="min-w-0 truncate font-medium">{brandName ?? "–"}</span>
            <Button
              variant="outline"
              size="dash"
              className="text-destructive max-md:w-full"
              onClick={() => setLeaving(true)}
            >
              {t("team.leave")}
            </Button>
          </div>
        </Card>
      )}

      <Card title={t("settings.deleteTitle")}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="min-w-0 truncate font-medium">{person ?? "–"}</span>
          <Button
            variant="outline"
            size="dash"
            className="text-destructive max-md:w-full"
            disabled={!me || (!!me.brand && !team.data)}
            onClick={() => setConfirm(true)}
          >
            {t("settings.deleteAction")}
          </Button>
        </div>
      </Card>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t("settings.deleteConfirm")}
        confirmLabel={t("settings.deleteAction")}
        destructive
        typeToConfirm={me?.email ?? undefined}
        onConfirm={() => remove.mutateAsync().catch(fail)}
      >
        <p className="m-0 text-muted-foreground">
          {t(alone ? "settings.deleteWhat" : "settings.deleteWhatMember")}
        </p>
      </ConfirmDialog>

      <ConfirmDialog
        open={leaving}
        onOpenChange={setLeaving}
        title={t("team.leaveConfirm", { email: "" })}
        confirmLabel={t("team.leave")}
        destructive
        onConfirm={() => (me ? leave.mutateAsync({ id: me.id, self: true }).catch(fail) : undefined)}
      />
    </>
  );
}

const NOTIFICATION_LABEL = {
  new_application: "settings.notifyNewApplication",
  post_submitted: "settings.notifyPostSubmitted",
  deadline_soon: "settings.notifyDeadlineSoon",
  team_joined: "settings.notifyTeamJoined",
} as const satisfies Record<BrandNotification, string>;

function Row({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1 py-1.5 [&+&]:shadow-[inset_0_1px_0_var(--border)]">
      <span className="text-muted-foreground">{label}</span>
      {children}
    </div>
  );
}

/**
 * The person's own name, saved when the field loses focus (or on Enter), like the brand profile: no
 * Save button. Keyed by the saved name, so a fresh `me` resets it. An empty or too long name is not sent.
 */
function NameField({ current, onError }: { current: string; onError: (e: unknown) => void }) {
  const { t } = useT();
  const tp = useTranslations("brand.profile");
  const save = useUpdateMyName();
  const [value, setValue] = useState(current);
  const parsed = PersonName.safeParse(value);
  const commit = () => {
    if (!parsed.success || parsed.data === current) return;
    save.mutate(parsed.data, {
      onSuccess: () => toast.success(tp("saved"), { id: "settings-name-saved" }),
      onError,
    });
  };
  return (
    <Input
      aria-label={t("settings.name")}
      autoComplete="name"
      placeholder={t("settings.namePh")}
      value={value}
      maxLength={80}
      aria-invalid={value.trim() !== "" && !parsed.success}
      onChange={(e) => setValue(e.target.value)}
      onBlur={commit}
      onKeyDown={(e) => {
        if (e.key === "Enter") e.currentTarget.blur();
      }}
      className="h-9 w-full max-w-72 max-md:max-w-none"
    />
  );
}

/** The switches, by what they are about. Every kind appears exactly once. */
const NOTIFICATION_GROUPS = [
  { title: "settings.notifyGroupApplications", items: ["new_application", "post_submitted"] },
  { title: "settings.notifyGroupListings", items: ["deadline_soon"] },
  { title: "settings.notifyGroupTeam", items: ["team_joined"] },
] as const satisfies { title: string; items: readonly BrandNotification[] }[];

/** E-mails sent at most once per listing per day. */
const CAPPED = new Set<BrandNotification>(["new_application", "post_submitted"]);
