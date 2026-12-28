import { useTranslations } from "next-intl";

/** How many messages wait in a chat: the red count on its row and on the applicant sheet's tab. */
export function UnreadBadge({ count }: { count: number }) {
  const t = useTranslations("dashboard.nav");
  if (count === 0) return null;
  return (
    <span className="inline-flex h-5 min-w-5 shrink-0 items-center justify-center rounded-full bg-destructive px-1.5 text-xs leading-none font-semibold text-white tabular-nums">
      <span aria-hidden="true">{count > 99 ? "99+" : count}</span>
      <span className="sr-only">{t("unreadMessages", { count })}</span>
    </span>
  );
}
