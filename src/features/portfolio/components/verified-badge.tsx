import { useTranslations } from "next-intl";
import { cn } from "@/lib/utils";
import type { PortfolioCreator } from "@/schemas";

/**
 * The green check after the creator's name: UGCMarket has checked and approved this profile (founders,
 * 2026-12-28). Sized by the text it stands next to. Not approved: nothing.
 */
export function VerifiedBadge({
  status,
  className,
}: {
  status: PortfolioCreator["review_status"];
  className?: string;
}) {
  const t = useTranslations("portfolio");
  if (status !== "approved") return null;
  return (
    <svg
      viewBox="50 50 412 412"
      role="img"
      aria-label={t("verified")}
      className={cn("inline-block size-[0.82em] shrink-0 text-verified", className)}
    >
      <title>{t("verified")}</title>
      <g fill="currentColor">
        <rect x="99" y="99" width="314" height="314" rx="42" />
        <rect x="99" y="99" width="314" height="314" rx="42" transform="rotate(45 256 256)" />
      </g>
      <path
        d="M207 256l33 32 64-65"
        fill="none"
        stroke="#fff"
        strokeWidth="43"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}
