"use client";

import { InstagramIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { CopyIcon } from "@solar-icons/react/linear/copy";
import { PhoneIcon } from "@solar-icons/react/linear/phone";
import { useTranslations } from "next-intl";
import { type ReactNode, useState } from "react";
import { toast } from "sonner";
import { useT } from "@/components/dashboard/i18n";
import { ContactLine } from "@/components/dashboard/sheet-parts";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { useCreatorContacts, useReportInstagramClick } from "@/features/creators/hooks";
import { useMe } from "@/features/me/hooks";

/**
 * How to reach the applicant, inside the sheet (founders, 2026-12-18): the brand no longer leaves for
 * the profile page to get it. Instagram and phone, never e-mail (founders, 2026-12-23). A known
 * account is there at once; the contacts endpoint (same as the profile's dialog) is asked only on request, so "contacts opened" stays a
 * real signal for the creator. An Instagram click is reported like on the profile. Mount it keyed by
 * the application: another applicant starts closed again.
 */
export function ApplicantContacts({
  handle,
  instagram,
  reveal = false,
}: {
  handle: string;
  instagram: string | null;
  /** Ask the endpoint as soon as it mounts: the caller's own control (an accordion) was the ask. */
  reveal?: boolean;
}) {
  const { t } = useT();
  const te = useTranslations();
  const me = useMe();
  const [asked, setAsked] = useState(reveal);
  // Asked for in the last minutes (here or on the profile): still in the cache, shown without a click.
  const q = useCreatorContacts(handle, me.data?.id, asked, "sheet");
  const reportClick = useReportInstagramClick("sheet");
  const accounts = [...new Set([instagram, q.data?.instagram].filter((v): v is string => !!v))];

  return (
    // ph-no-capture: contacts never go into session replays.
    <div className="ph-no-capture flex flex-col gap-2 max-md:gap-0">
      {accounts.map((account) => (
        <Row key={account} copy={`https://www.instagram.com/${account}/`}>
          <ContactLine
            icon={<HugeiconsIcon icon={InstagramIcon} strokeWidth={2} />}
            href={`https://www.instagram.com/${account}/`}
            external
            onClick={() => reportClick(handle)}
            className="font-medium"
          >
            @{account}
          </ContactLine>
        </Row>
      ))}
      {q.data?.phone && (
        <Row copy={q.data.phone}>
          <ContactLine
            icon={<PhoneIcon />}
            href={`tel:${q.data.phone.replace(/[^\d+]/g, "")}`}
            className="font-medium tabular-nums"
          >
            {q.data.phone}
          </ContactLine>
        </Row>
      )}
      {asked && q.isPending && <Skeleton aria-hidden="true" className="h-5 w-44 rounded-full" />}
      {q.isError && (
        <p role="alert" className="m-0 text-destructive">
          {te.has(q.error.message as never) ? te(q.error.message as never) : te("errors.unknown")}
        </p>
      )}
      {q.data && !accounts.length && !q.data.phone && (
        <p className="m-0 text-muted-foreground">{te("creator.contacts.empty")}</p>
      )}
      {!q.data && !asked && (
        <Button
          variant="outline"
          size="dash"
          className="mt-1 self-start max-md:w-full"
          onClick={() => setAsked(true)}
        >
          {t("applications.showContacts")}
        </Button>
      )}
    </div>
  );
}

/** A contact with its copy button at the end. */
function Row({ copy, children }: { copy: string; children: ReactNode }) {
  const { t } = useT();
  return (
    <div className="flex min-w-0 items-center justify-between gap-2">
      {children}
      <button
        type="button"
        aria-label={t("applications.copy")}
        title={t("applications.copy")}
        onClick={async () => {
          try {
            await navigator.clipboard.writeText(copy);
            toast.success(t("applications.copied"));
          } catch {
            toast.error(t("applications.copyFailed"));
          }
        }}
        className="relative inline-flex size-8 shrink-0 press items-center justify-center rounded-full text-muted-foreground hover:bg-muted hover:text-foreground max-md:size-11"
      >
        <CopyIcon aria-hidden="true" className="size-4" />
      </button>
    </div>
  );
}
