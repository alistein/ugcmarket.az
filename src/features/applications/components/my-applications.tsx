"use client";

import { useFormatter, useTranslations } from "next-intl";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Switch } from "@/components/ui/switch";
import { Link } from "@/i18n/navigation";
import {
  type MyApplication,
  useCreatorNotificationPrefs,
  useMyApplications,
  useUpdateCreatorNotificationPrefs,
} from "../hooks";

/**
 * /me/applications: the creator's applications, newest first, each with the brand's result once there is
 * one (spec "Application results for creators", D9): accepted, or declined with the reason and the
 * brand's note. The team's private statuses never show here. The switch decides whether results also
 * come by e-mail (D10).
 */
export function MyApplications() {
  const t = useTranslations();
  const list = useMyApplications();
  const prefs = useCreatorNotificationPrefs();
  const save = useUpdateCreatorNotificationPrefs();

  return (
    <main className="mx-auto flex w-full max-w-3xl flex-1 flex-col gap-6 px-4 py-10">
      <h1 className="m-0 text-2xl font-semibold tracking-[-0.025em]">{t("pages.creatorApplications")}</h1>

      <label className="flex min-h-11 cursor-pointer items-center justify-between gap-4">
        <span className="flex min-w-0 flex-col">
          <span id="notify-application_results">{t("myApplications.emailSwitch")}</span>
          <span className="text-xs text-muted-foreground">{t("myApplications.emailHint")}</span>
        </span>
        {prefs.data ? (
          <Switch
            aria-labelledby="notify-application_results"
            checked={prefs.data.application_results}
            onCheckedChange={(on) => save.mutate({ application_results: on })}
          />
        ) : (
          <Skeleton className="h-6 w-10 shrink-0 rounded-full" />
        )}
      </label>

      {list.isError ? (
        <p role="alert" className="m-0 text-destructive">
          {t("common.loadFailed")}
        </p>
      ) : !list.data ? (
        <div className="flex flex-col gap-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : list.data.length === 0 ? (
        <div className="flex flex-col items-start gap-3">
          <p className="m-0 text-muted-foreground">{t("myApplications.empty")}</p>
          <Button nativeButton={false} render={<Link href="/campaigns" />}>
            {t("myApplications.browse")}
          </Button>
        </div>
      ) : (
        <ul className="m-0 flex list-none flex-col gap-3 p-0">
          {list.data.map((a) => (
            <Row key={a.id} application={a} />
          ))}
        </ul>
      )}
    </main>
  );
}

function Row({ application: a }: { application: MyApplication }) {
  const t = useTranslations("myApplications");
  const format = useFormatter();
  const brand = a.campaign?.brand?.name ?? "";
  const title = a.campaign?.title || t("untitled");
  const reason = a.result_reason && a.result_reason !== "other" ? t(`reasons.${a.result_reason}`) : null;

  return (
    <li className="flex flex-col gap-3 rounded-2xl bg-card p-4 shadow-soft">
      <div className="flex items-start gap-3">
        <NamedAvatar name={brand || "?"} src={a.campaign?.brand?.logo_url} square />
        <div className="flex min-w-0 flex-1 flex-col">
          {a.campaign ? (
            <Link
              href={`/campaigns/${a.campaign.id}`}
              className="font-medium [overflow-wrap:anywhere] hover:underline"
            >
              {title}
            </Link>
          ) : (
            <span className="font-medium">{title}</span>
          )}
          <span className="text-sm text-muted-foreground">
            {[brand, format.dateTime(new Date(a.created_at), { day: "numeric", month: "long" })]
              .filter(Boolean)
              .join(" · ")}
          </span>
        </div>
        {a.result === "accepted" ? (
          <Badge variant="mint">{t("accepted")}</Badge>
        ) : a.result === "declined" ? (
          <Badge variant="secondary">{t("declined")}</Badge>
        ) : null}
      </div>
      {a.result === "accepted" && <p className="m-0 text-sm text-muted-foreground">{t("acceptedHint")}</p>}
      {a.result === "declined" && (reason || a.result_note) && (
        <div className="flex flex-col gap-1 text-sm text-muted-foreground">
          {reason && <p className="m-0">{reason}</p>}
          {a.result_note && (
            <p className="m-0 [overflow-wrap:anywhere]">{t("brandNote", { note: a.result_note })}</p>
          )}
        </div>
      )}
    </li>
  );
}
