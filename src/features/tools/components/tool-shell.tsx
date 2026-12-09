import { getTranslations } from "next-intl/server";
import { PublicHeader } from "@/components/shared/public-header";
import { Logo } from "@/components/shared/logo";
import { Link } from "@/i18n/navigation";
import type { Locale } from "@/i18n/routing";
import { cn } from "@/lib/utils";
import { TOOLS, type ToolKey, toolPath } from "../tools";

/** The landing's canvas: warm background with a faint dot grid. */
export const CANVAS =
  "bg-background bg-[radial-gradient(color-mix(in_oklch,var(--foreground)_9%,transparent)_1px,transparent_1px)] bg-size-[22px_22px]";

export const toolCard =
  "rounded-[2rem] bg-card shadow-(--shadow-raised) ring-1 ring-foreground/[0.04] dark:ring-white/[0.07]";

/**
 * Frame of every free tool page: the landing's look (dot canvas, centred heading, big tight title),
 * the tool, then a quiet row of the other tools. `tool` = the page's own tool; none on the hub.
 */
export async function ToolShell({
  locale,
  tool,
  title,
  sub,
  wide,
  children,
}: {
  locale: Locale;
  tool?: ToolKey;
  title: string;
  sub: string;
  /** Wider column for tools with a form and a result side by side. */
  wide?: boolean;
  children: React.ReactNode;
}) {
  const t = await getTranslations({ locale, namespace: "tools" });
  const others = TOOLS.filter((x) => x.key !== tool);
  const link = "underline-offset-4 hover:text-foreground hover:underline";

  return (
    <div className={cn("flex min-h-dvh flex-col text-foreground", CANVAS)}>
      <PublicHeader className="mx-auto flex w-full max-w-6xl items-center gap-2 px-4 py-4 print:hidden" />
      <main
        className={cn("mx-auto w-full flex-1 px-4 pt-8 pb-24 sm:pt-16", wide ? "max-w-6xl" : "max-w-3xl")}
      >
        <header className="mx-auto flex max-w-2xl flex-col items-center text-center print:hidden">
          {tool && (
            <Link
              href="/tools"
              className="inline-flex h-7 items-center rounded-full bg-card px-3 text-xs font-medium text-muted-foreground shadow-(--shadow-soft) ring-1 ring-foreground/[0.05] transition-colors hover:text-foreground"
            >
              {t("hub.kicker")}
            </Link>
          )}
          <h1 className="mt-5 font-heading text-4xl leading-[1.04] font-semibold tracking-[-0.035em] text-balance sm:text-6xl">
            {title}
          </h1>
          <p className="mt-4 max-w-xl text-lg text-pretty text-muted-foreground">{sub}</p>
        </header>

        <div className="mt-10 sm:mt-14">{children}</div>

        {tool && (
          <nav aria-label={t("hub.more")} className="mx-auto mt-24 max-w-3xl print:hidden">
            <h2 className="text-center font-heading text-2xl font-semibold tracking-[-0.025em]">
              {t("hub.more")}
            </h2>
            <ul className="mt-6 grid gap-2.5 sm:grid-cols-2">
              {others.map((x) => (
                <li key={x.key}>
                  <Link
                    href={toolPath(x.key)}
                    className="block rounded-3xl bg-card px-5 py-4 shadow-(--shadow-soft) ring-1 ring-foreground/[0.04] [transition:scale_160ms_var(--ease-out)] active:scale-[0.98] dark:ring-white/[0.07]"
                  >
                    <span className="block text-[15px] font-medium">{t(`${x.key}.name`)}</span>
                    <span className="mt-0.5 block text-sm text-muted-foreground">{t(`${x.key}.short`)}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </nav>
        )}
      </main>
      <footer className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-4 px-4 pt-10 pb-[calc(2.5rem+env(safe-area-inset-bottom))] text-sm text-muted-foreground print:hidden">
        <Link href="/" className="text-base text-foreground">
          <Logo />
        </Link>
        <nav className="flex flex-wrap gap-x-4 gap-y-2">
          <Link href="/campaigns" className={link}>
            {t("footer.listings")}
          </Link>
          <Link href="/tools" className={link}>
            {t("hub.kicker")}
          </Link>
          <Link href="/blog" className={link}>
            {t("footer.blog")}
          </Link>
        </nav>
      </footer>
    </div>
  );
}
