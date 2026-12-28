"use client";

import type { ReactNode } from "react";
import { useT } from "@/components/dashboard/i18n";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import {
  BRAND_SWITCHES,
  type BrandNotificationPrefs,
  type BrandNotificationPrefsInput,
  type BrandSwitch,
  NEW_APPLICATION_MODES,
  type NewApplicationMode,
} from "@/schemas";

/**
 * A brand member's e-mail settings (spec "Brand e-mail preferences"): how many new-application e-mails,
 * the daily summary and the on/off e-mails. The same fields on the dashboard's Settings and on the
 * e-mail settings page opened from an e-mail. `prefs` undefined: still loading.
 */
export function EmailPrefsFields({
  prefs,
  onChange,
}: {
  prefs: BrandNotificationPrefs | undefined;
  onChange: (change: BrandNotificationPrefsInput) => void;
}) {
  const { t } = useT();
  const modes = NEW_APPLICATION_MODES.map((m) => ({ value: m, label: t(`settings.notifyMode.${m}`) }));

  return (
    <div className="flex flex-col gap-4">
      {GROUPS.map((group) => (
        <div key={group.title} role="group" aria-labelledby={`notify-${group.title}`}>
          <h3
            id={`notify-${group.title}`}
            className="m-0 pb-1 text-xs font-medium tracking-normal text-muted-foreground"
          >
            {t(group.title)}
          </h3>
          {/* A hairline between rows, not above the first. */}
          <div className="flex flex-col [&>*+*]:shadow-[inset_0_1px_0_var(--border)]">
            {group.items.map((name) =>
              name === "new_application" ? (
                <Row key={name} id="notify-new_application" label={t("settings.notifyNewApplication")}>
                  {prefs ? (
                    <Select
                      items={modes}
                      value={prefs.new_application_mode}
                      onValueChange={(v) => v && onChange({ new_application_mode: v as NewApplicationMode })}
                    >
                      <SelectTrigger aria-labelledby="notify-new_application" className="max-md:h-11">
                        <SelectValue />
                      </SelectTrigger>
                      <SelectContent align="end">
                        {modes.map((m) => (
                          <SelectItem key={m.value} value={m.value}>
                            {m.label}
                          </SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
                  ) : (
                    <Skeleton className="h-9 w-44 shrink-0 rounded-full" />
                  )}
                </Row>
              ) : (
                // Not in the answer: its column is not in the database yet (chat).
                (name !== "chat_messages" || prefs?.chat_messages !== undefined) && (
                  <SwitchRow key={name} name={name} prefs={prefs} onChange={onChange} />
                )
              ),
            )}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Everything on, or everything off (the Settings card's "Hamısı"). On sets new applications to up to 5 a day. */
export const allOn = (prefs: BrandNotificationPrefs) =>
  prefs.new_application_mode !== "off" || BRAND_SWITCHES.some((k) => prefs[k]);

export const setAll = (prefs: BrandNotificationPrefs, on: boolean): BrandNotificationPrefsInput => ({
  new_application_mode: on
    ? prefs.new_application_mode === "off"
      ? "capped5"
      : prefs.new_application_mode
    : "off",
  ...(Object.fromEntries(BRAND_SWITCHES.filter((k) => prefs[k] !== undefined).map((k) => [k, on])) as Record<
    BrandSwitch,
    boolean
  >),
});

function SwitchRow({
  name,
  prefs,
  onChange,
}: {
  name: BrandSwitch;
  prefs: BrandNotificationPrefs | undefined;
  onChange: (change: BrandNotificationPrefsInput) => void;
}) {
  const { t } = useT();
  const hint = HINT[name];
  return (
    // A label, so the whole row (44px) takes the tap, not only the switch.
    <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4 py-1.5">
      <span className="flex min-w-0 flex-col">
        <span id={`notify-${name}`}>{t(LABEL[name])}</span>
        {hint && <span className="text-xs text-muted-foreground">{t(hint)}</span>}
      </span>
      {prefs ? (
        <Switch
          aria-labelledby={`notify-${name}`}
          className="data-checked:bg-foreground"
          checked={prefs[name]}
          onCheckedChange={(on) => onChange({ [name]: on })}
        />
      ) : (
        <Skeleton className="h-6 w-10 shrink-0 rounded-full" />
      )}
    </label>
  );
}

function Row({ id, label, children }: { id: string; label: string; children: ReactNode }) {
  return (
    <div className="flex min-h-11 flex-wrap items-center justify-between gap-x-4 gap-y-1.5 py-1.5">
      <span id={id}>{label}</span>
      {children}
    </div>
  );
}

const LABEL = {
  daily_summary: "settings.notifyDailySummary",
  post_submitted: "settings.notifyPostSubmitted",
  chat_messages: "settings.notifyChatMessages",
  deadline_soon: "settings.notifyDeadlineSoon",
  team_joined: "settings.notifyTeamJoined",
} as const satisfies Record<BrandSwitch, string>;

const HINT = {
  daily_summary: "settings.notifyDailySummaryHint",
  post_submitted: "settings.notifyOncePerDay",
  chat_messages: "settings.notifyChatMessagesHint",
  deadline_soon: null,
  team_joined: null,
} as const satisfies Record<BrandSwitch, string | null>;

/** The settings, by what they are about. Every one appears exactly once. */
const GROUPS = [
  {
    title: "settings.notifyGroupApplications",
    items: ["new_application", "daily_summary", "chat_messages", "post_submitted"],
  },
  { title: "settings.notifyGroupListings", items: ["deadline_soon"] },
  { title: "settings.notifyGroupTeam", items: ["team_joined"] },
] as const satisfies { title: string; items: readonly (BrandSwitch | "new_application")[] }[];
