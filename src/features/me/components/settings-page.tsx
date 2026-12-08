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
import { allOn, EmailPrefsFields, setAll } from "@/features/brands/components/email-prefs-fields";
import { useNotificationPrefs, useUpdateNotificationPrefs } from "@/features/brands/notification-hooks";
import { useRemoveMember, useTeam } from "@/features/team/hooks";
import { ApiClientError } from "@/lib/api-client";
import { PersonName } from "@/schemas";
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
                checked={allOn(prefs.data)}
                onCheckedChange={(on) => savePrefs.mutate(setAll(prefs.data, on), { onError: notify })}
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
          <EmailPrefsFields
            prefs={prefs.data}
            onChange={(change) => savePrefs.mutate(change, { onError: notify })}
          />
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
