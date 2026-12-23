"use client";

import { InstagramIcon, Location01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { SetupIntro } from "@/components/shared/setup-intro";
import { Badge } from "@/components/ui/badge";
import { SetupAccount } from "@/features/auth/components/setup-account";
import { useMyBrand } from "../hooks";
import { HomePage } from "./dashboard/home-page";

const STEPS = ["about", "contacts"] as const;

/** /brand: the setup intro before the brand exists, the dashboard home (Əsas) after. */
export function BrandHome() {
  const t = useTranslations("common");
  const { data, isPending, isError } = useMyBrand();
  if (isPending) return <HomePage ready={false} />;
  if (isError)
    return (
      <p role="alert" className="text-sm text-destructive">
        {t("loadFailed")}
      </p>
    );
  return data ? <HomePage /> : <BrandSetupPrompt />;
}

function BrandSetupPrompt() {
  const t = useTranslations("brand.dashboard");
  const ts = useTranslations("brand.steps");
  return (
    <>
      <SetupAccount />
      <SetupIntro
        eyebrow={t("setupEyebrow")}
        eyebrowVariant="brand"
        title={t("setupTitle")}
        body={t("setupBody")}
        steps={STEPS.map((s) => ({ title: ts(`${s}.title`), subtitle: ts(`${s}.subtitle`) }))}
        note={t("contactRule")}
        cta={{ label: t("setupCta"), href: "/brand/profile" }}
        visual={<SetupVisual />}
      />
    </>
  );
}

/** Decorative: a listing as creators will see it. Static (seen once), aria-hidden. */
function SetupVisual() {
  const t = useTranslations("brand.dashboard.visual");
  const brandName = t("brandName");
  return (
    <div aria-hidden className="relative mx-auto h-[26rem] w-full max-w-[26rem] select-none">
      {/* backdrop blobs */}
      <div className="absolute inset-x-6 top-6 bottom-10 rounded-[2.5rem] bg-muted" />
      <div className="absolute top-0 right-2 size-28 rounded-[2rem] bg-sky [background-image:radial-gradient(var(--sky-ink)_1px,transparent_1.2px)] [background-size:8px_8px] opacity-60" />
      <div className="absolute bottom-2 left-0 size-24 rounded-full bg-sun" />

      {/* listing card */}
      <div className="absolute top-14 left-1/2 w-[19rem] -translate-x-1/2 rotate-2 rounded-3xl bg-card p-5 shadow-(--shadow-float)">
        <div className="flex items-center gap-3">
          <NamedAvatar name={brandName} square className="size-11" />
          <div className="min-w-0">
            <p className="font-semibold tracking-[-0.02em]">{brandName}</p>
            <p className="text-sm text-muted-foreground">{t("category")}</p>
          </div>
        </div>
        <p className="mt-4 text-lg leading-snug font-semibold tracking-[-0.02em]">{t("title")}</p>
        <div className="mt-3 flex flex-wrap gap-1.5">
          <Badge variant="sky">
            <HugeiconsIcon icon={InstagramIcon} strokeWidth={2} />
            Reels
          </Badge>
          <Badge variant="mint">150 AZN</Badge>
        </div>
        <div className="mt-4 flex items-center justify-between border-t border-border/70 pt-3 text-sm text-muted-foreground">
          <span className="flex items-center gap-1.5">
            <HugeiconsIcon icon={Location01Icon} strokeWidth={2} className="size-4" />
            {t("city")}
          </span>
          <span>{t("deadline")}</span>
        </div>
      </div>

      {/* applicants chip */}
      <div className="absolute right-0 bottom-16 flex rotate-[4deg] items-center gap-2.5 rounded-2xl bg-card py-2.5 pr-4 pl-2.5 shadow-(--shadow-raised)">
        <div className="flex -space-x-2">
          {["Nigar", "Elvin", "Aysel"].map((n) => (
            <NamedAvatar key={n} name={n} size="sm" single className="ring-2 ring-card" />
          ))}
        </div>
        <p className="text-sm font-medium tabular-nums">{t("applicants")}</p>
      </div>

      {/* new applicant chip */}
      <div className="absolute top-4 left-0 rotate-[-5deg] rounded-full bg-foreground px-3.5 py-2 text-sm text-background shadow-(--shadow-raised)">
        {t("newApplicant")}
      </div>
    </div>
  );
}
