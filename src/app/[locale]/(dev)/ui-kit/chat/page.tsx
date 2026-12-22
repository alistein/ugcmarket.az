"use client";

import { MaximizeSquareMinimalisticIcon } from "@solar-icons/react/linear/maximize-square-minimalistic";
import { MinimizeSquareMinimalisticIcon } from "@solar-icons/react/linear/minimize-square-minimalistic";
import { RestartIcon } from "@solar-icons/react/linear/restart";
import { useLocale } from "next-intl";
import { notFound } from "next/navigation";
import { type ReactNode, Suspense, useEffect, useLayoutEffect, useRef, useState } from "react";
import { LanguageSwitch } from "@/components/dashboard/language-switch";
import { SegmentedControl } from "@/components/dashboard/segmented-control";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";
import { AdminMoment } from "./admin";
import { goTo, useScenario } from "./scenario";
import { STEPS } from "./steps";

/**
 * Chat walkthrough (spec "UGCMarket Chat: v1 spec"): the brand's dashboard and the creator's phone side by
 * side, each a real page in its own frame, so both lay out for their own screen width. What is sent on
 * one side arrives on the other. `./brand` and `./creator` also open on their own, e.g. in two windows.
 * Sample data, nothing is saved. Dev only, same rule as /ui-kit.
 */
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SHOW_UI_KIT !== "1") notFound();
  return (
    <Suspense>
      <Walkthrough />
    </Suspense>
  );
}

const UI = {
  title: ["Brend və kreator söhbəti", "Brand and creator chat"],
  discuss: ["Müzakirə üçün", "To discuss"],
  back: ["Geri", "Back"],
  next: ["Növbəti", "Next"],
  restart: ["Əvvəldən", "Start over"],
  reset: ["Sıfırlayın", "Reset"],
  steps: ["Addımlar", "Steps"],
  brand: ["Brend", "Brand"],
  creator: ["Kreator", "Creator"],
  screen: ["Ekran", "Screen"],
  computer: ["Kompüter", "Computer"],
  phone: ["Telefon", "Phone"],
  open: ["Ayrıca açın", "Open on its own"],
  full: ["Tam ekran", "Full screen"],
  small: ["Kiçildin", "Exit full screen"],
} as const;

const LAST = STEPS.length - 1;
/** Which side a step happens on: the one shown on a narrow screen. */
const CREATOR_STEPS = new Set([2, 3, 4, 7, 10, 11]);

function Walkthrough() {
  const s = useScenario();
  const locale = useLocale();
  const lang = locale === "en" ? 1 : 0;
  const t = (key: keyof typeof UI) => UI[key][lang];
  const [device, setDevice] = useState<"computer" | "phone">("computer");
  // Narrow screens show one side at a time: the step's own, until the other one is picked.
  const [picked, setPicked] = useState<{ step: number; side: "brand" | "creator" } | null>(null);
  if (!s) return null;
  const step = STEPS[s.step]!;
  const own = CREATOR_STEPS.has(s.step) ? "creator" : "brand";
  const side = picked?.step === s.step ? picked.side : own;

  return (
    <div className="mx-auto flex w-full max-w-[1480px] flex-col gap-4 px-4 py-5 text-sm sm:px-6">
      <header className="flex flex-wrap items-center gap-3">
        <h1 className="m-0 mr-auto text-xl font-semibold tracking-[-0.02em]">{t("title")}</h1>
        {s.step !== LAST && (
          <SegmentedControl
            className="lg:hidden"
            label={t("screen")}
            value={side}
            onChange={(v) => setPicked({ step: s.step, side: v })}
            segments={[
              { value: "brand", label: t("brand") },
              { value: "creator", label: t("creator") },
            ]}
          />
        )}
        {/* Messages, the decision, the video link, a blocked chat: all gone, and both sides start over. */}
        <Button variant="outline" size="sm" className="max-md:h-11" onClick={() => goTo(0)}>
          <RestartIcon aria-hidden="true" />
          {t("reset")}
        </Button>
        <LanguageSwitch />
      </header>

      <nav aria-label={t("steps")} className="-mx-1 flex gap-1 overflow-x-auto px-1 py-1">
        {STEPS.map((x, i) => (
          <button
            key={x.name[1]}
            type="button"
            aria-current={i === s.step ? "step" : undefined}
            onClick={() => goTo(i)}
            className="h-9 shrink-0 press rounded-full px-3 font-medium text-muted-foreground outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/30 aria-[current=step]:bg-foreground aria-[current=step]:text-background max-md:h-11"
          >
            {i + 1}. {x.name[lang]}
          </button>
        ))}
      </nav>

      <section
        aria-live="polite"
        className="grid items-start gap-x-8 gap-y-3 md:grid-cols-[1.3fr_1fr_auto] lg:min-h-24"
      >
        <div className="flex flex-col gap-1">
          <h2 className="m-0 text-lg leading-snug font-semibold tracking-[-0.02em]">{step.title[lang]}</h2>
          <p className="m-0 max-w-[68ch] text-pretty text-muted-foreground">{step.text[lang]}</p>
        </div>
        <div className="flex flex-col gap-1">
          {step.questions.length > 0 && <h3 className="m-0 text-[13px] font-semibold">{t("discuss")}</h3>}
          <ul className="m-0 list-none p-0 text-muted-foreground">
            {step.questions.map(([id, az, en]) => (
              <li key={id}>
                <span className="font-medium text-foreground">{id}</span> {lang ? en : az}
              </li>
            ))}
          </ul>
        </div>
        <div className="flex gap-2 max-md:*:flex-1">
          <Button variant="outline" disabled={s.step === 0} onClick={() => goTo(s.step - 1)}>
            {t("back")}
          </Button>
          <Button
            className="bg-foreground text-background hover:bg-foreground/90"
            onClick={() => goTo(s.step === LAST ? 0 : s.step + 1)}
          >
            {s.step === LAST ? t("restart") : t("next")}
          </Button>
        </div>
      </section>

      {s.step === LAST ? (
        <AdminMoment />
      ) : (
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_390px]">
          <Side
            title={t("brand")}
            open={t("open")}
            full={t("full")}
            small={t("small")}
            href={`/${locale}/ui-kit/chat/brand`}
            className={cn(side !== "brand" && "max-lg:hidden")}
            control={
              <SegmentedControl
                className="max-md:hidden"
                label={t("screen")}
                value={device}
                onChange={setDevice}
                segments={[
                  { value: "computer", label: t("computer") },
                  { value: "phone", label: t("phone") },
                ]}
              />
            }
            // A dashboard needs a computer's width: drawn at 1160px and scaled down to fit.
            width={device === "computer" ? 1160 : 390}
          />
          <Side
            title={t("creator")}
            open={t("open")}
            full={t("full")}
            small={t("small")}
            href={`/${locale}/ui-kit/chat/creator`}
            className={cn(side !== "creator" && "max-lg:hidden")}
            width={390}
          />
        </div>
      )}
    </div>
  );
}

/** One side: a frame of its own, `width` wide inside whatever room there is. Phones show it as it is. */
function Side({
  title,
  href,
  open,
  full,
  small,
  width,
  control,
  className,
}: {
  title: string;
  href: string;
  open: string;
  /** The button's two labels. */
  full: string;
  small: string;
  width: number;
  control?: ReactNode;
  className?: string;
}) {
  const box = useRef<HTMLDivElement>(null);
  const [room, setRoom] = useState(0);
  // Over the whole window. The frame stays the same element, so nothing typed or opened in it is lost.
  const [expanded, setExpanded] = useState(false);
  useEffect(() => {
    if (!expanded) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setExpanded(false);
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [expanded]);
  useLayoutEffect(() => {
    const el = box.current;
    if (!el) return;
    const watch = new ResizeObserver(([entry]) => setRoom(entry!.contentRect.width));
    watch.observe(el);
    return () => watch.disconnect();
  }, []);
  const computer = width > 390;
  // Under a tablet's width a scaled dashboard is unreadable: show its phone layout.
  const inner = computer ? (room < 640 ? room : Math.max(width, room)) : Math.min(width, room);
  const scale = inner ? room / inner : 1;
  const zoom = computer ? scale : 1;
  return (
    <section
      aria-label={title}
      className={cn(
        "flex min-w-0 flex-col gap-2",
        expanded && "fixed inset-0 z-50 bg-background p-3",
        className,
      )}
    >
      <div className="flex min-h-9 items-center gap-3">
        <h2 className="m-0 text-sm font-semibold">{title}</h2>
        <a
          href={href}
          target="_blank"
          className="mr-auto text-[13px] text-muted-foreground underline-offset-2 hover:text-foreground hover:underline"
        >
          {open}
        </a>
        {control}
        <Button variant="outline" size="sm" className="max-md:h-11" onClick={() => setExpanded((v) => !v)}>
          {expanded ? (
            <MinimizeSquareMinimalisticIcon aria-hidden="true" />
          ) : (
            <MaximizeSquareMinimalisticIcon aria-hidden="true" />
          )}
          {expanded ? small : full}
        </Button>
      </div>
      <div ref={box} className={expanded ? "min-h-0 flex-1" : "h-[clamp(560px,calc(100dvh-316px),860px)]"}>
        {room > 0 && (
          <iframe
            title={title}
            src={href}
            style={{ width: inner, height: `${100 / zoom}%`, transform: `scale(${zoom})` }}
            className={cn(
              "block origin-top-left border-0 bg-background shadow-[0_0_0_1px_oklch(0.2_0.012_50/0.1),var(--shadow-raised)]",
              computer ? "rounded-[22px]" : "mx-auto rounded-[32px]",
            )}
          />
        )}
      </div>
    </section>
  );
}
