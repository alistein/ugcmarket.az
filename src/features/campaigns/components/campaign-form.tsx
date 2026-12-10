"use client";

import { CategoryIcon } from "@/components/shared/category-icon";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft01Icon,
  ArrowRight01Icon,
  Clock01Icon,
  InstagramIcon,
  Tick02Icon,
} from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useLocale, useTranslations } from "next-intl";
import { startTransition, useId, useState } from "react";
import { Controller, type FieldError, type UseFormReturn, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Card } from "@/components/dashboard/card";
import { Field } from "@/components/shared/form-field";
import { InfoTip } from "@/components/shared/info-tip";
import { LoadingState } from "@/components/shared/loading-state";
import { SkeletonBack, SkeletonChips, SkeletonField } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import {
  Combobox,
  ComboboxContent,
  ComboboxItem,
  ComboboxTrigger,
  ComboboxValue,
} from "@/components/ui/combobox";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { type MyBrand, useMyBrand } from "@/features/brands/hooks";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import {
  CITIES,
  CREATOR_CATEGORIES,
  CampaignDraft,
  CampaignInput,
  type CampaignFormValues,
  type Deliverable,
  ENABLED_PRICE_FORMATS,
} from "@/schemas";
import {
  COMPENSATION_TYPES,
  BARTER_GIFT_TYPES,
  GIFT_TYPES,
  MIN_FOLLOWER_OPTIONS,
  STEP_FIELDS,
  STEPS,
  type Step,
  emptyCampaignForm,
  localToday,
  toPayload,
} from "../form";
import { useCreateCampaign, useSetCampaignStatus } from "../hooks";
import { ChipGroup } from "@/features/creators/components/form-bits";
import { ChoiceChips, NumberStepper } from "./form-controls";
import { ListingCard, type ListingCardData } from "./listing-card";

export type CampaignForm = UseFormReturn<CampaignFormValues, unknown, CampaignInput>;

/** /brand/campaigns/new — needs a brand profile first. */
export function NewCampaignPage() {
  const t = useTranslations("common");
  const { data: brand, isPending, isError } = useMyBrand();
  // Next keeps this page mounted (hidden) after we leave it, so a finished wizard would come back
  // on its last step with the old values. A new key after each save starts the next one fresh.
  const [run, setRun] = useState(0);
  if (isPending) return <FormSkeleton />;
  if (isError)
    return (
      <p role="alert" className="text-sm text-destructive">
        {t("loadFailed")}
      </p>
    );
  return brand ? (
    <CreateCampaign key={run} brand={brand} onDone={() => setRun((n) => n + 1)} />
  ) : (
    <NeedsBrand />
  );
}

/**
 * Mirrors the listing form. "create": back, step bar, step 1 fields, footer, preview card.
 * "edit": back, status badge, title, the first section, preview card.
 */
export function FormSkeleton({ variant = "create" }: { variant?: "create" | "edit" }) {
  return (
    <LoadingState className="grid grid-cols-1 gap-x-16 gap-y-8 lg:grid-cols-[minmax(0,1fr)_20rem]">
      <div className="min-w-0">
        <SkeletonBack />
        {variant === "create" ? (
          <>
            <Skeleton className="h-4 w-20" />
            <div className="mt-3 flex gap-1.5">
              {[0, 1, 2].map((i) => (
                <Skeleton key={i} className="h-1.5 flex-1 rounded-full" />
              ))}
            </div>
            <Skeleton className="mt-6 h-9 w-64 max-w-full sm:h-10" />
          </>
        ) : (
          <>
            <Skeleton className="h-6 w-24 rounded-full" />
            <Skeleton className="mt-3 h-9 w-72 max-w-full sm:h-10" />
          </>
        )}
        <Skeleton className="mt-2.5 h-5 w-full max-w-md" />
        {variant === "edit" && <Skeleton className="mt-8 h-7 w-40" />}
        <div className={cn("grid gap-6", variant === "create" ? "mt-6" : "mt-5")}>
          <SkeletonField labelWidth="w-28" />
          <SkeletonField labelWidth="w-32" className="sm:max-w-sm" />
          <SkeletonField textarea rows={6} labelWidth="w-20" />
          <div className="grid gap-2">
            <Skeleton className="h-3.5 w-32" />
            <SkeletonChips widths={["w-20", "w-20", "w-16", "w-40"]} />
            <Skeleton className="h-3 w-48" />
          </div>
          <SkeletonField textarea rows={3} labelWidth="w-20" />
        </div>
        {variant === "create" && (
          <div className="mt-8 flex justify-end gap-3 border-t border-border/70 pt-6">
            <Skeleton className="h-10 w-40 rounded-full" />
            <Skeleton className="h-10 w-36 rounded-full" />
          </div>
        )}
      </div>
      <div className="hidden lg:block lg:pt-24">
        <Skeleton className="mb-3 h-4 w-48" />
        <div className="rounded-3xl bg-card p-5 shadow-(--shadow-raised)">
          <div className="flex items-center gap-3">
            <Skeleton className="size-11 rounded-[28%]" />
            <div className="grid gap-1.5">
              <Skeleton className="h-4 w-28" />
              <Skeleton className="h-3.5 w-20" />
            </div>
          </div>
          <Skeleton className="mt-4 h-5 w-4/5" />
          <Skeleton className="mt-3 h-8 w-24" />
          <div className="mt-3 flex gap-1.5">
            <Skeleton className="h-6 w-16 rounded-full" />
            <Skeleton className="h-6 w-14 rounded-full" />
          </div>
          <div className="mt-4 border-t border-border/70 pt-3">
            <Skeleton className="h-4 w-28" />
          </div>
        </div>
      </div>
    </LoadingState>
  );
}

function NeedsBrand() {
  const t = useTranslations("campaign.form");
  return (
    <div className="mx-auto grid max-w-md justify-items-center py-16 text-center">
      <h1 className="text-2xl font-semibold tracking-[-0.03em]">{t("needsBrandTitle")}</h1>
      <p className="mt-2 text-pretty text-muted-foreground">{t("needsBrandBody")}</p>
      <Button size="lg" className="mt-6" nativeButton={false} render={<Link href="/brand/profile" />}>
        {t("needsBrandCta")}
      </Button>
    </div>
  );
}

export function BackToBrand() {
  const t = useTranslations("common");
  return (
    <Link
      href="/brand"
      className="mb-6 inline-flex items-center gap-1.5 text-sm font-medium text-foreground/80 transition-colors hover:text-foreground"
    >
      <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} className="size-4" />
      {t("back")}
    </Link>
  );
}

// ── Create wizard ───────────────────────────────────────────────────────────
function CreateCampaign({ brand, onDone }: { brand: MyBrand; onDone: () => void }) {
  const t = useTranslations("campaign.form");
  const te = useTranslations();
  const router = useRouter();
  const [step, setStep] = useState<Step>("what");
  const form: CampaignForm = useForm({
    resolver: zodResolver(CampaignInput),
    defaultValues: emptyCampaignForm(),
    mode: "onTouched",
  });
  const create = useCreateCampaign();
  const setStatus = useSetCampaignStatus();
  const busy = create.isPending || setStatus.isPending;
  const index = STEPS.indexOf(step);
  const last = index === STEPS.length - 1;
  const approved = brand.review_status === "approved";

  const onError = (e: unknown) => {
    const key = e instanceof ApiClientError ? e.message : "errors.unknown";
    toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
  };

  /** Back to the dashboard; the wizard resets in the same transition, so it never flashes empty. */
  const finish = () =>
    startTransition(() => {
      router.replace("/brand");
      onDone();
    });

  const goTo = (s: Step) => {
    setStep(s);
    window.scrollTo({ top: 0 });
  };

  const next = async () => {
    const ok = await form.trigger([...STEP_FIELDS[step]], { shouldFocus: true });
    if (ok) goTo(STEPS[index + 1]);
  };

  const jumpToFirstError = (errors: object) => {
    const bad = STEPS.find((s) => STEP_FIELDS[s].some((f) => f in errors));
    if (bad && bad !== step) goTo(bad);
    toast.error(t("fixErrors"));
  };

  /** Draft: whatever is filled in so far (only types and limits are checked). */
  const saveDraft = async () => {
    const draft = parseDraft(form);
    if (!draft) return jumpToFirstError(form.formState.errors);
    try {
      await create.mutateAsync(toPayload(draft));
      toast.success(t("savedDraft"));
      finish();
    } catch (e) {
      onError(e);
    }
  };

  /** Publish: the complete listing. Created as a draft, then published (the API decides review vs live). */
  const publish = form.handleSubmit(async (v) => {
    try {
      const created = await create.mutateAsync(toPayload(v));
      const res = await setStatus.mutateAsync({ id: created.id, status: "published" });
      toast.success(res.status === "published" ? t("published") : t("sentForReview"));
      finish();
    } catch (e) {
      onError(e);
    }
  }, jumpToFirstError);

  return (
    <div className="grid grid-cols-1 gap-x-10 gap-y-8 lg:grid-cols-[minmax(0,48rem)_20rem]">
      <div className="min-w-0">
        <BackToBrand />
        <Stepper current={index} onBack={(i) => goTo(STEPS[i])} />

        <form
          noValidate
          className="mt-8 grid grid-cols-1 content-start gap-5"
          onSubmit={(e) => {
            e.preventDefault();
            if (last) void publish();
            else void next();
          }}
        >
          <h1 className="m-0 text-[30px] leading-tight font-semibold tracking-[-0.025em] max-md:text-2xl">
            {t(`steps.${step}.title`)}
          </h1>

          {step === "what" && <WhatFields form={form} />}
          {step === "who" && <WhoFields form={form} />}
          {step === "pay" && <PayFields form={form} />}

          <div className="mt-1 grid gap-4">
            {last && !approved && (
              <p className="flex items-start gap-2 text-sm text-muted-foreground">
                <HugeiconsIcon icon={Clock01Icon} strokeWidth={2} className="mt-0.5 size-4 shrink-0" />
                {t("reviewNote")}
              </p>
            )}
            <div className="flex flex-wrap items-center gap-3">
              {index > 0 && (
                <Button type="button" variant="ghost" size="lg" onClick={() => goTo(STEPS[index - 1])}>
                  <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} data-icon="inline-start" />
                  {t("back")}
                </Button>
              )}
              <div className="ml-auto flex flex-wrap items-center justify-end gap-3">
                {/* Any step: a draft doesn't need the required fields yet. */}
                <Button
                  type="button"
                  variant="ghost"
                  size="lg"
                  disabled={busy}
                  onClick={() => void saveDraft()}
                >
                  {t("saveDraft")}
                </Button>
                <Button type="submit" size="lg" className="min-w-36" disabled={busy}>
                  {last ? t("publish") : t("next")}
                  {!last && <HugeiconsIcon icon={ArrowRight01Icon} strokeWidth={2} data-icon="inline-end" />}
                </Button>
              </div>
            </div>
          </div>
        </form>
      </div>

      <Preview form={form} brand={brand} />
    </div>
  );
}

/**
 * The three steps by name: done ones carry a tick and can be reopened, the current one is dark,
 * the rest wait in grey. Going forward is only through "Next" (it checks the step).
 */
function Stepper({ current, onBack }: { current: number; onBack: (index: number) => void }) {
  const t = useTranslations("campaign.form");
  return (
    <nav aria-label={t("step", { current: current + 1, total: STEPS.length })}>
      <ol className="m-0 flex list-none items-center gap-2 p-0">
        {STEPS.map((s, i) => {
          const done = i < current;
          const here = i === current;
          const label = t(`steps.${s}.short`);
          const dot = (
            <span
              className={cn(
                "inline-flex size-6 shrink-0 items-center justify-center rounded-full text-xs font-semibold tabular-nums",
                here && "bg-foreground text-background",
                done && "bg-mint text-mint-ink",
                !here && !done && "bg-muted text-muted-foreground",
              )}
            >
              {done ? <HugeiconsIcon icon={Tick02Icon} strokeWidth={2.5} className="size-3.5" /> : i + 1}
            </span>
          );
          return (
            <li key={s} className="flex min-w-0 items-center gap-2">
              {i > 0 && <span aria-hidden className="h-px w-6 shrink-0 bg-border max-sm:w-3" />}
              {done ? (
                <button
                  type="button"
                  onClick={() => onBack(i)}
                  className="flex min-h-11 min-w-0 press items-center gap-2 rounded-full text-sm font-medium text-foreground"
                >
                  {dot}
                  <span className="truncate max-sm:sr-only">{label}</span>
                </button>
              ) : (
                <span
                  aria-current={here ? "step" : undefined}
                  className={cn(
                    "flex min-h-11 min-w-0 items-center gap-2 text-sm font-medium",
                    !here && "text-muted-foreground",
                  )}
                >
                  {dot}
                  <span className={cn("truncate", !here && "max-sm:sr-only")}>{label}</span>
                </span>
              )}
            </li>
          );
        })}
      </ol>
    </nav>
  );
}

/** One group of fields: a dashboard card with a heading. */
function Group({
  title,
  actions,
  children,
}: {
  title: string;
  actions?: React.ReactNode;
  children: React.ReactNode;
}) {
  return (
    <Card title={title} actions={actions}>
      <div className="grid gap-5 pt-1">{children}</div>
    </Card>
  );
}

/**
 * Checks the form against the draft rules (types and limits, nothing required), shows any
 * problems on the fields, and returns the draft payload, or null when something is wrong.
 */
export function parseDraft(form: CampaignForm): CampaignDraft | null {
  form.clearErrors();
  const r = CampaignDraft.safeParse(form.getValues());
  if (r.success) return r.data;
  for (const issue of r.error.issues) {
    const field = issue.path[0] as keyof CampaignFormValues | undefined;
    if (field) form.setError(field, { message: issue.message }, { shouldFocus: true });
  }
  return null;
}

/** Desktop only: the listing card updating as the brand types. */
export function Preview({ form, brand }: { form: CampaignForm; brand: MyBrand }) {
  const t = useTranslations("campaign.form");
  const v = useWatch({ control: form.control });
  const value = Number(v.compensation_value);
  return (
    <aside className="hidden lg:sticky lg:top-8 lg:block lg:self-start lg:pt-[7.5rem]">
      <p className="mb-3 text-sm text-muted-foreground">{t("previewLabel")}</p>
      <ListingCard
        data={{
          title: typeof v.title === "string" ? v.title.trim() : "",
          description: typeof v.description === "string" ? v.description.trim() || null : null,
          brand: { name: brand.name, logo_url: brand.logo_url, category: brand.category },
          category: v.category as string | undefined,
          deliverables: ((v.deliverables ?? []) as Partial<Deliverable>[]).flatMap((d) =>
            d?.format ? [{ format: d.format, count: Number(d.count) || 1 }] : [],
          ),
          compensation_type: (v.compensation_type as string) ?? "money",
          compensation_value: Number.isFinite(value) && value > 0 ? value : null,
          compensation_details:
            typeof v.compensation_details === "string" &&
            (v.compensation_type === "barter" || (v.gift_type && v.gift_type !== "none"))
              ? v.compensation_details.trim()
              : null,
          gift_type: v.gift_type as ListingCardData["gift_type"],
          creators_needed: Number(v.creators_needed) || 0,
          currency: "AZN",
          city: (v.city as string) || null,
          deadline: (v.deadline as string) || null,
          min_followers: Number(v.min_followers) || 0,
        }}
      />
    </aside>
  );
}

// ── Step 1: what (the brief) ────────────────────────────────────────────────
export function WhatFields({ form }: { form: CampaignForm }) {
  const t = useTranslations("campaign.form");
  const tt = useTranslations("taxonomy");
  const locale = useLocale();
  const { register, control, formState } = form;
  const errors = formState.errors;
  const description = useWatch({ control, name: "description" });
  const descLength = typeof description === "string" ? description.length : 0;

  return (
    <>
      <Group title={t("groups.basics")}>
        <Field required label={t("title")} error={errors.title}>
          {(a) => <Input {...a} {...register("title")} maxLength={120} placeholder={t("titlePh")} />}
        </Field>
        <div className="grid gap-5 sm:max-w-sm">
          <Field required label={t("category")} error={errors.category}>
            {(a) => (
              <Controller
                control={control}
                name="category"
                render={({ field }) => (
                  // 20+ directions: searchable (founders, 2026-11-26).
                  <Combobox
                    items={CREATOR_CATEGORIES}
                    autoHighlight
                    itemToStringLabel={(c: string) => tt(`categories.${c}` as never)}
                    locale={locale}
                    value={(field.value as string | undefined) || null}
                    onValueChange={(v) => field.onChange(v ?? undefined)}
                    // Focus moves into the search field on open, so "touched" is when the popup closes.
                    onOpenChange={(open) => {
                      if (!open) field.onBlur();
                    }}
                  >
                    <ComboboxTrigger
                      id={a.id}
                      aria-invalid={a["aria-invalid"]}
                      aria-describedby={a["aria-describedby"]}
                      className="w-full"
                    >
                      <ComboboxValue placeholder={t("categoryPh")}>
                        {(c: string) => tt(`categories.${c}` as never)}
                      </ComboboxValue>
                    </ComboboxTrigger>
                    <ComboboxContent searchPlaceholder={t("categorySearch")} empty={t("categoryEmpty")}>
                      {(c: (typeof CREATOR_CATEGORIES)[number]) => (
                        <ComboboxItem key={c} value={c}>
                          <CategoryIcon category={c} className="text-muted-foreground" />
                          {tt(`categories.${c}`)}
                        </ComboboxItem>
                      )}
                    </ComboboxContent>
                  </Combobox>
                )}
              />
            )}
          </Field>
        </div>
      </Group>
      <Group title={t("groups.brief")}>
        <Field
          required
          label={t("description")}
          error={errors.description}
          aside={<span className="text-xs text-muted-foreground tabular-nums">{descLength}/4000</span>}
        >
          {(a) => (
            <Textarea
              {...a}
              {...register("description")}
              rows={6}
              maxLength={4000}
              placeholder={t("descriptionPh")}
            />
          )}
        </Field>
        <Field required label={t("requirements")} error={errors.requirements}>
          {(a) => (
            <Textarea
              {...a}
              {...register("requirements")}
              rows={3}
              maxLength={2000}
              placeholder={t("requirementsPh")}
            />
          )}
        </Field>
      </Group>
      <Group
        title={t("groups.format")}
        actions={
          <span className="inline-flex items-center gap-1.5 text-sm text-muted-foreground">
            <HugeiconsIcon icon={InstagramIcon} strokeWidth={2} className="size-4" />
            Instagram
            <InfoTip text={t("networkNote")} label={t("networkNote")} />
          </span>
        }
      >
        <Field required label={t("format")} error={errors.deliverables as FieldError | undefined}>
          {(a) => (
            <Controller
              control={control}
              name="deliverables"
              render={({ field }) => (
                <DeliverablesInput
                  value={(field.value ?? []) as Deliverable[]}
                  onChange={field.onChange}
                  invalid={a["aria-invalid"]}
                  describedBy={a["aria-describedby"]}
                />
              )}
            />
          )}
        </Field>
      </Group>
    </>
  );
}

// ── Step 2: who (the creators) ──────────────────────────────────────────────
export function WhoFields({ form }: { form: CampaignForm }) {
  const t = useTranslations("campaign.form");
  const tt = useTranslations("taxonomy");
  const locale = useLocale();
  const compact = new Intl.NumberFormat(locale, { notation: "compact", maximumFractionDigits: 1 });
  const { control, formState } = form;
  const errors = formState.errors;
  const creatorsId = useId();

  return (
    <Group title={t("groups.creators")}>
      <div className="grid gap-2">
        <label htmlFor={creatorsId} className="text-sm font-medium">
          {t("creatorsNeeded")}
        </label>
        <Controller
          control={control}
          name="creators_needed"
          render={({ field }) => (
            <NumberStepper
              id={creatorsId}
              value={Number(field.value) || 1}
              onChange={field.onChange}
              min={1}
              max={100}
              decreaseLabel={t("less")}
              increaseLabel={t("more")}
            />
          )}
        />
      </div>
      <Field label={t("minFollowers")} error={errors.min_followers}>
        {(a) => (
          <Controller
            control={control}
            name="min_followers"
            render={({ field }) => (
              <ChoiceChips
                ariaLabel={t("minFollowers")}
                options={MIN_FOLLOWER_OPTIONS}
                value={Number(field.value) as (typeof MIN_FOLLOWER_OPTIONS)[number]}
                onChange={field.onChange}
                label={(n) => (n === 0 ? t("anyone") : `${compact.format(n)}+`)}
                describedBy={a["aria-describedby"]}
              />
            )}
          />
        )}
      </Field>
      <Field label={t("city")} error={errors.city} className="sm:max-w-xs">
        {(a) => (
          <Controller
            control={control}
            name="city"
            render={({ field }) => (
              <Select
                items={[
                  { value: "any", label: t("anyCity") },
                  ...CITIES.map((c) => ({ value: c, label: tt(`cities.${c}`) })),
                ]}
                value={(field.value as string) || "any"}
                onValueChange={(v) => field.onChange(!v || v === "any" ? "" : v)}
              >
                <SelectTrigger
                  id={a.id}
                  aria-invalid={a["aria-invalid"]}
                  aria-describedby={a["aria-describedby"]}
                  className="w-full"
                >
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="any">{t("anyCity")}</SelectItem>
                  {CITIES.map((c) => (
                    <SelectItem key={c} value={c}>
                      {tt(`cities.${c}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            )}
          />
        )}
      </Field>
    </Group>
  );
}

/**
 * Formats as chips; each chosen format gets its own count below ("3 × Reels, 1 × Stories").
 * Order follows the chips, so the listing reads the same everywhere.
 */
function DeliverablesInput({
  value,
  onChange,
  invalid,
  describedBy,
}: {
  value: Deliverable[];
  onChange: (v: Deliverable[]) => void;
  invalid?: boolean;
  describedBy?: string;
}) {
  const t = useTranslations("campaign.form");
  const tt = useTranslations("taxonomy");
  const counts = new Map(value.map((d) => [d.format, d.count]));

  const pick = (formats: (typeof ENABLED_PRICE_FORMATS)[number][]) =>
    onChange(
      ENABLED_PRICE_FORMATS.filter((f) => formats.includes(f)).map((f) => ({
        format: f,
        count: counts.get(f) ?? 1,
      })),
    );
  const setCount = (format: string, count: number) =>
    onChange(value.map((d) => (d.format === format ? { ...d, count } : d)));

  return (
    <div className="grid gap-4">
      <ChipGroup
        options={ENABLED_PRICE_FORMATS}
        value={value.map((d) => d.format) as (typeof ENABLED_PRICE_FORMATS)[number][]}
        onChange={pick}
        label={(f) => tt(`formats.${f}`)}
        invalid={invalid}
        describedBy={describedBy}
      />
      {value.length > 0 && (
        <div className="grid gap-1">
          <p className="text-sm text-muted-foreground">{t("countsLabel")}</p>
          <ul className="grid">
            {value.map((d) => {
              const name = tt(`formats.${d.format}` as never);
              return (
                <li key={d.format} className="flex items-center justify-between gap-4 py-1 sm:max-w-sm">
                  <span className="font-medium">{name}</span>
                  <NumberStepper
                    value={d.count}
                    onChange={(n) => setCount(d.format, n)}
                    min={1}
                    max={20}
                    decreaseLabel={`${t("less")}: ${name}`}
                    increaseLabel={`${t("more")}: ${name}`}
                  />
                </li>
              );
            })}
          </ul>
        </div>
      )}
    </div>
  );
}

// ── Step 3: pay and deadline (the offer) ────────────────────────────────────
export function PayFields({ form }: { form: CampaignForm }) {
  const t = useTranslations("campaign.form");
  const tt = useTranslations("taxonomy");
  const { register, control, formState } = form;
  const errors = formState.errors;
  const type = useWatch({ control, name: "compensation_type" });
  const gift = useWatch({ control, name: "gift_type" });
  // Barter is always a product or a service, so "none" isn't offered there.
  const barter = type === "barter";
  // What exactly is given: only when there is a gift (barter has its own field below, D7).
  const extra = gift && gift !== "none" && (
    <Field label={t("giftDetails")} error={errors.compensation_details}>
      {(a) => (
        <Input {...a} {...register("compensation_details")} maxLength={300} placeholder={t("extraPh")} />
      )}
    </Field>
  );

  return (
    <>
      <Group title={t("groups.pay")}>
        <Field label={t("compensation")} error={errors.compensation_type}>
          {(a) => (
            <Controller
              control={control}
              name="compensation_type"
              render={({ field }) => (
                <ChoiceChips
                  ariaLabel={t("compensation")}
                  options={COMPENSATION_TYPES}
                  value={field.value as (typeof COMPENSATION_TYPES)[number]}
                  onChange={field.onChange}
                  label={(c) => tt(`compensation.${c}`)}
                  describedBy={a["aria-describedby"]}
                />
              )}
            />
          )}
        </Field>

        <Field required={barter} label={barter ? t("giftBarter") : t("gift")} error={errors.gift_type}>
          {(a) => (
            <Controller
              control={control}
              name="gift_type"
              render={({ field }) => (
                <ChoiceChips
                  ariaLabel={barter ? t("giftBarter") : t("gift")}
                  options={barter ? BARTER_GIFT_TYPES : GIFT_TYPES}
                  invalid={!!errors.gift_type}
                  value={(field.value ?? "none") as (typeof GIFT_TYPES)[number]}
                  onChange={field.onChange}
                  label={(g) => tt(`gift.${g}`)}
                  describedBy={a["aria-describedby"]}
                />
              )}
            />
          )}
        </Field>

        {type === "money" && (
          // Paid: the amount, plus what exactly the gift is when there is one.
          <div className="grid gap-5 sm:grid-cols-[minmax(0,14rem)_minmax(0,1fr)]">
            <Field required label={t("amount")} error={errors.compensation_value}>
              {(a) => (
                <div className="relative">
                  <Input
                    {...a}
                    {...register("compensation_value")}
                    inputMode="decimal"
                    placeholder="150"
                    className="pr-14 tabular-nums"
                  />
                  <span className="pointer-events-none absolute inset-y-0 right-4 flex items-center text-sm text-muted-foreground">
                    AZN
                  </span>
                </div>
              )}
            </Field>
            {extra}
          </div>
        )}
        {/* Bid: creators name their price when applying (no budget ceiling, 2026-11-26). */}
        {type === "bid" && extra}
        {type === "barter" && (
          <Field required label={t("offer")} error={errors.compensation_details}>
            {(a) => (
              <Input
                {...a}
                {...register("compensation_details")}
                maxLength={300}
                placeholder={t("offerPh")}
              />
            )}
          </Field>
        )}
      </Group>
      <Group title={t("groups.deadline")}>
        <Field required label={t("deadline")} error={errors.deadline} className="sm:max-w-xs">
          {(a) => <Input {...a} {...register("deadline")} type="date" min={localToday()} />}
        </Field>
      </Group>
    </>
  );
}
