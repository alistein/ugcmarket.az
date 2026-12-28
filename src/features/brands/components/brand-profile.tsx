"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft01Icon, LockIcon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { Controller, type UseFormReturn, useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Field } from "@/components/shared/form-field";
import { LoadingState } from "@/components/shared/loading-state";
import { SkeletonBack, SkeletonField } from "@/components/shared/skeletons";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { Textarea } from "@/components/ui/textarea";
import { SetupAccount } from "@/features/auth/components/setup-account";
import { AvatarField, FormSection } from "@/features/creators/components/form-bits";
import { Link, useRouter } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { BRAND_CATEGORIES, BrandProfileInput, type BrandProfileFormValues, PersonNameInput } from "@/schemas";
import { useMe } from "@/features/me/hooks";
import { type MyBrand, useCreateBrand, useMyBrand } from "../hooks";
import { DashboardProfile, ProfileSkeleton } from "./dashboard/profile-page";

export type BrandForm = UseFormReturn<BrandProfileFormValues, unknown, BrandProfileInput>;

const EMPTY: BrandProfileFormValues = {
  name: "",
  logo_url: null,
  category: undefined as unknown as BrandProfileFormValues["category"],
  website: "",
  about: "",
  contact_instagram: "",
  contact_phone: "",
  contact_email: "",
};

export function toForm(b: MyBrand): BrandProfileFormValues {
  return {
    name: b.name,
    logo_url: b.logo_url,
    category: b.category as BrandProfileFormValues["category"],
    website: b.website ?? "",
    about: b.about ?? "",
    contact_instagram: b.brand_contacts?.instagram ?? "",
    contact_phone: b.brand_contacts?.phone ?? "",
    contact_email: b.brand_contacts?.email ?? "",
  };
}

/** /brand/profile — one short form: creates the brand the first time, edits it after. */
export function BrandProfilePage() {
  const t = useTranslations("common");
  const { data, isPending, isError } = useMyBrand();
  const { data: me } = useMe();
  // With a brand the page sits in the dashboard shell; before setup it is the old full-width form.
  if (isPending) return me?.brand ? <ProfileSkeleton /> : <FormSkeleton />;
  if (isError)
    return (
      <p role="alert" className="text-sm text-destructive">
        {t("loadFailed")}
      </p>
    );
  return data ? <DashboardProfile brand={data} /> : <CreateBrand />;
}

/** Mirrors the profile form: title, then the two FormSections (label column + fields). */
function FormSkeleton() {
  const section =
    "grid grid-cols-1 gap-x-12 gap-y-5 border-t border-border/70 py-10 first:border-t-0 first:pt-0 lg:grid-cols-[14rem_minmax(0,1fr)]";
  const label = (
    <div className="grid content-start gap-2">
      <Skeleton className="h-6 w-36" />
      <Skeleton className="h-4 w-44" />
    </div>
  );
  return (
    <LoadingState>
      <SkeletonBack />
      <Skeleton className="h-9 w-80 max-w-full sm:h-10" />
      <Skeleton className="mt-2.5 h-5 w-full max-w-lg" />
      <div className="mt-8">
        <div className={section}>
          {label}
          <div className="grid min-w-0 gap-5">
            <div className="flex items-center gap-4">
              <Skeleton className="size-20 shrink-0 rounded-[28%]" />
              <div className="grid gap-1.5">
                <Skeleton className="h-4 w-12" />
                <Skeleton className="h-4 w-56 max-w-full" />
              </div>
            </div>
            <div className="grid gap-5 sm:grid-cols-2">
              <SkeletonField />
              <SkeletonField labelWidth="w-28" />
            </div>
            <SkeletonField labelWidth="w-12" />
          </div>
        </div>
        <div className={section}>
          {label}
          <div className="grid min-w-0 gap-5">
            <Skeleton className="h-4 w-full max-w-md" />
            <div className="grid gap-5 sm:grid-cols-2">
              <SkeletonField labelWidth="w-20" />
              <SkeletonField labelWidth="w-16" />
              <SkeletonField labelWidth="w-14" />
            </div>
          </div>
        </div>
      </div>
    </LoadingState>
  );
}

function BackToBrand() {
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

export function useServerError() {
  const t = useTranslations();
  return (e: unknown) => {
    const key = e instanceof ApiClientError ? e.message : "errors.unknown";
    toast.error(t.has(key as never) ? t(key as never) : t("errors.unknown"));
  };
}

// ── First time ──────────────────────────────────────────────────────────────
function CreateBrand() {
  const t = useTranslations("brand.profile");
  const router = useRouter();
  const form: BrandForm = useForm({
    resolver: zodResolver(BrandProfileInput),
    defaultValues: EMPTY,
    mode: "onTouched",
  });
  // The person creating the brand is its first member, not the brand: their own name is asked apart.
  const { data: me } = useMe();
  const person = useForm<PersonNameInput>({
    resolver: zodResolver(PersonNameInput),
    values: { full_name: me?.full_name ?? "" },
    resetOptions: { keepDirtyValues: true },
    mode: "onTouched",
  });
  const create = useCreateBrand();
  const onError = useServerError();

  // mutateAsync, not mutate callbacks: the new brand lands in the cache, this form unmounts (the page
  // switches to the dashboard profile) and per-call callbacks of an unmounted mutation never run.
  // The promise still resolves, so the brand goes straight to home.
  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    const nameOk = await person.trigger();
    await form.handleSubmit(async (v) => {
      if (!nameOk) return;
      try {
        await create.mutateAsync({ ...v, full_name: person.getValues("full_name").trim() });
      } catch (err) {
        onError(err);
        return;
      }
      toast.success(t("created"));
      router.replace("/brand");
    })();
  };

  return (
    <div>
      <BackToBrand />
      <h1 className="text-3xl font-semibold tracking-[-0.03em] text-balance sm:text-4xl">
        {t("createTitle")}
      </h1>
      <p className="mt-1.5 text-pretty text-muted-foreground">{t("createSubtitle")}</p>
      <SetupAccount className="mt-3" />

      <form noValidate onSubmit={submit} className="mt-8 grid grid-cols-1">
        <FormSection title={t("personTitle")} description={t("personSubtitle")}>
          <Field required label={t("fullName")} error={person.formState.errors.full_name}>
            {(a) => (
              <Input
                {...a}
                {...person.register("full_name")}
                autoComplete="name"
                placeholder={t("fullNamePh")}
              />
            )}
          </Field>
        </FormSection>
        <BrandFields form={form} />
        <div className="flex flex-col-reverse gap-4 border-t border-border/70 pt-6 sm:flex-row sm:items-center">
          <p className="text-sm text-pretty text-muted-foreground">{t("reviewNote")}</p>
          <Button type="submit" size="lg" className="min-w-40 sm:ml-auto" disabled={create.isPending}>
            {t("create")}
          </Button>
        </div>
      </form>
    </div>
  );
}

// ── Fields (shared by the setup form and the dashboard cards) ───────────────
function BrandFields({ form }: { form: BrandForm }) {
  const t = useTranslations("brand.profile");
  const ts = useTranslations("brand.steps");
  return (
    <>
      <FormSection title={ts("about.title")} description={ts("about.subtitle")}>
        <AboutFields form={form} />
      </FormSection>
      <FormSection title={ts("contacts.title")} description={ts("contacts.subtitle")}>
        <p className="flex items-start gap-2 text-sm text-muted-foreground">
          <HugeiconsIcon icon={LockIcon} strokeWidth={2} className="mt-0.5 size-4 shrink-0" />
          {t("contactsHint")}
        </p>
        <ContactFields form={form} />
      </FormSection>
    </>
  );
}

/** Logo, name, category, website; `about` (the public text) only where the caller asks for it. */
/** Autosave state of one field (dashboard profile only): see Field's `status`. */
export type FieldStatus = (name: keyof BrandProfileFormValues) => "saving" | "saved" | undefined;

export function AboutFields({
  form,
  about = false,
  status,
}: {
  form: BrandForm;
  about?: boolean;
  status?: FieldStatus;
}) {
  const t = useTranslations("brand.profile");
  const tc = useTranslations("taxonomy.brandCategories");
  const { register, control, formState } = form;
  const errors = formState.errors;
  const name = useWatch({ control, name: "name" });
  const aboutText = useWatch({ control, name: "about" });

  return (
    <>
      <Controller
        control={control}
        name="logo_url"
        render={({ field }) => (
          <AvatarField
            logo
            value={(field.value as string | null) ?? null}
            name={typeof name === "string" ? name : ""}
            onChange={(v) => field.onChange(v)}
            labels={{
              label: t("logo"),
              hint: t("logoHint"),
              remove: t("logoRemove"),
              cropHint: t("logoCrop"),
            }}
          />
        )}
      />
      <div className="grid gap-5 sm:grid-cols-2">
        <Field required label={t("name")} error={errors.name} status={status?.("name")}>
          {(a) => (
            <Input {...a} {...register("name")} autoComplete="organization" placeholder={t("namePh")} />
          )}
        </Field>
        <Field
          required
          label={t("category")}
          error={errors.category}
          status={status?.("category")}
          statusAt="select"
        >
          {(a) => (
            <Controller
              control={control}
              name="category"
              render={({ field }) => (
                <Select
                  items={BRAND_CATEGORIES.map((c) => ({ value: c, label: tc(c) }))}
                  value={(field.value as string | undefined) || null}
                  onValueChange={(v) => field.onChange(v ?? undefined)}
                >
                  <SelectTrigger
                    id={a.id}
                    aria-invalid={a["aria-invalid"]}
                    aria-describedby={a["aria-describedby"]}
                    className="w-full"
                    onBlur={field.onBlur}
                  >
                    <SelectValue placeholder={t("categoryPh")} />
                  </SelectTrigger>
                  <SelectContent>
                    {BRAND_CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>
                        {tc(c)}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              )}
            />
          )}
        </Field>
        <Field
          className="sm:col-span-2"
          label={t("website")}
          error={errors.website}
          status={status?.("website")}
        >
          {(a) => (
            <Input
              {...a}
              {...register("website")}
              type="url"
              inputMode="url"
              autoComplete="url"
              autoCapitalize="none"
              autoCorrect="off"
              placeholder="nurkafe.az"
            />
          )}
        </Field>
      </div>
      {about && (
        <Field
          label={t("about")}
          error={errors.about}
          status={status?.("about")}
          statusAt="top"
          aside={
            <span className="text-xs text-muted-foreground tabular-nums">
              {typeof aboutText === "string" ? aboutText.length : 0}/300
            </span>
          }
        >
          {(a) => (
            <Textarea {...a} {...register("about")} rows={3} maxLength={300} placeholder={t("aboutPh")} />
          )}
        </Field>
      )}
    </>
  );
}

export function ContactFields({ form, status }: { form: BrandForm; status?: FieldStatus }) {
  const t = useTranslations("brand.profile");
  const { register, formState } = form;
  const errors = formState.errors;
  return (
    <div className="grid gap-5 sm:grid-cols-2">
      <Field
        required
        label={t("instagram")}
        error={errors.contact_instagram}
        status={status?.("contact_instagram")}
      >
        {(a) => (
          <Input
            {...a}
            {...register("contact_instagram")}
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="@"
          />
        )}
      </Field>
      <Field required label={t("phone")} error={errors.contact_phone} status={status?.("contact_phone")}>
        {(a) => (
          <Input
            {...a}
            {...register("contact_phone")}
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="+994 50 123 45 67"
          />
        )}
      </Field>
      <Field required label={t("email")} error={errors.contact_email} status={status?.("contact_email")}>
        {(a) => (
          <Input
            {...a}
            {...register("contact_email")}
            type="email"
            inputMode="email"
            autoComplete="email"
            autoCapitalize="none"
            autoCorrect="off"
            placeholder="info@nurkafe.az"
          />
        )}
      </Field>
    </div>
  );
}
