"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { CopyIcon } from "@solar-icons/react/linear/copy";
import { DangerCircleIcon } from "@solar-icons/react/linear/danger-circle";
import { InfoCircleIcon } from "@solar-icons/react/linear/info-circle";
import { SquareArrowRightUpIcon } from "@solar-icons/react/linear/square-arrow-right-up";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useEffectEvent, useId, useRef, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { Card } from "@/components/dashboard/card";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { useT } from "@/components/dashboard/i18n";
import { PageHeader } from "@/components/dashboard/page-header";
import { StatusPill, statusTone } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";
import { Link } from "@/i18n/navigation";
import { env } from "@/lib/env";
import { BrandProfileInput, type BrandProfileFormValues } from "@/schemas";
import { type MyBrand, useDeleteBrand, useUpdateBrand } from "../../hooks";
import { AboutFields, type BrandForm, ContactFields, toForm, useServerError } from "../brand-profile";

/** Quiet time after the last keystroke before the profile is saved. */
const AUTOSAVE_MS = 800;
const SAVED_TOAST = "brand-profile-saved";
/** How long a saved field keeps its check mark. */
const SAVED_MS = 1600;
type Name = keyof BrandProfileFormValues;

/**
 * /brand/profile in the dashboard (wiki decisions/brand-dashboard): three cards. Brend (what creators
 * see, with the review status), Əlaqə (private, Instagram is the only one creators get), Açıq səhifə.
 * No Save button: changes save on their own a moment after typing stops (founders, 2026-12-07).
 */
export function DashboardProfile({ brand }: { brand: MyBrand }) {
  const { t } = useT();
  const tp = useTranslations("brand.profile");
  const ts = useTranslations("brand.dashboard.status");
  const form: BrandForm = useForm({
    resolver: zodResolver(BrandProfileInput),
    values: toForm(brand),
    resetOptions: { keepDirtyValues: true },
    mode: "onTouched",
  });
  const update = useUpdateBrand();
  const onError = useServerError();
  // Members see the profile; only owners change it (the API and RLS refuse a member's save).
  const canEdit = brand.role === "owner";
  const values = useWatch({ control: form.control });
  const { isDirty } = form.formState;
  // A snapshot the server refused: not sent again until the user changes something.
  const refused = useRef<string | null>(null);
  // Per field: a spinner from the first keystroke (waiting for the debounce) until its save lands,
  // then a check for a moment. The fields a request carries, and the ones it just saved.
  const [sending, setSending] = useState<ReadonlySet<Name>>(new Set());
  const [saved, setSaved] = useState<ReadonlySet<Name>>(new Set());
  const savedTimer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(savedTimer.current), []);

  // No Save button: what is on screen is saved once typing stops, if it passes the schema (invalid
  // fields show their error and wait). The sent snapshot becomes the baseline, so anything typed
  // while the request runs stays dirty and goes in the next save.
  const flush = useEffectEvent(() => {
    if (!canEdit || update.isPending || !form.formState.isDirty) return;
    const snapshot = form.getValues();
    const key = JSON.stringify(snapshot);
    if (key === refused.current) return;
    const input = BrandProfileInput.safeParse(snapshot);
    if (!input.success) return;
    const before = form.formState.defaultValues;
    const fields = new Set(
      (Object.keys(snapshot) as Name[]).filter((n) => (snapshot[n] ?? "") !== (before?.[n] ?? "")),
    );
    setSending(fields);
    update.mutate(input.data, {
      onSettled: () => setSending(new Set()),
      onSuccess: () => {
        form.reset(snapshot, { keepValues: true });
        setSaved(fields);
        clearTimeout(savedTimer.current);
        savedTimer.current = setTimeout(() => setSaved(new Set()), SAVED_MS);
        // One toast per burst of saves: a new save replaces the one still on screen.
        toast.success(tp("saved"), {
          id: SAVED_TOAST,
          position: "top-right",
          // Slides in from the right edge and back out the same way (sonner moves on Y by default).
          className:
            "data-[mounted=false]:[transform:translateX(calc(100%_+_1.5rem))]! data-[removed=true]:[transform:translateX(calc(100%_+_1.5rem))]!",
        });
      },
      onError: (e) => {
        refused.current = key;
        onError(e);
      },
    });
  });
  // Changed = differs from the last saved value. Not `dirtyFields`: a `values:` reset with
  // keepDirtyValues leaves that list stale after a save.
  const { errors, defaultValues } = form.formState;
  const changed = (name: Name) => (values[name] ?? "") !== (defaultValues?.[name] ?? "");
  const status = (name: Name) =>
    // An invalid field shows its error instead: it is not going anywhere until fixed.
    errors[name]
      ? undefined
      : sending.has(name) || (name !== "logo_url" && changed(name))
        ? "saving"
        : saved.has(name)
          ? "saved"
          : undefined;
  useEffect(() => {
    if (!isDirty || update.isPending) return;
    const id = setTimeout(flush, AUTOSAVE_MS);
    return () => clearTimeout(id);
  }, [values, isDirty, update.isPending]);
  // Leaving the page with a change still waiting: save it now.
  useEffect(() => () => flush(), []);

  return (
    <>
      <PageHeader title={t("nav.profile")} />

      <form noValidate onSubmit={(e) => e.preventDefault()}>
        <fieldset disabled={!canEdit} className="m-0 flex min-w-0 flex-col gap-5 border-0 p-0">
          <Card
            title={t("profile.brand")}
            actions={
              <StatusPill tone={statusTone[brand.review_status] ?? "secondary"}>
                {brand.review_status === "approved"
                  ? t("profile.approved")
                  : ts(`${brand.review_status}.badge`)}
              </StatusPill>
            }
          >
            {brand.review_status === "rejected" && (
              <p role="status" className="m-0 flex items-start gap-2 text-destructive">
                <DangerCircleIcon aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
                <span className="min-w-0 [overflow-wrap:anywhere] whitespace-pre-line">
                  {brand.review_reason ?? ts("rejected.body")}
                </span>
              </p>
            )}
            <div className="grid max-w-3xl gap-5 pt-1">
              <AboutFields form={form} about status={status} />
            </div>
          </Card>

          <Card
            title={
              <span className="inline-flex items-center gap-1.5">
                {t("profile.contacts")}
                <InfoTip text={t("profile.contactsInfo")} />
              </span>
            }
          >
            <div className="max-w-3xl pt-1">
              <ContactFields form={form} status={status} />
            </div>
          </Card>
        </fieldset>
      </form>

      {brand.slug && <PublicPageCard slug={brand.slug} />}

      {canEdit && <DeleteBrandCard name={brand.name} />}
    </>
  );
}

/**
 * Owners only: the brand is an entity of its own, so it is deleted here, not with anyone's account.
 * Everyone in it keeps their account. Typing the brand's name confirms.
 */
function DeleteBrandCard({ name }: { name: string }) {
  const { t } = useT();
  const remove = useDeleteBrand();
  const onError = useServerError();
  const [open, setOpen] = useState(false);
  return (
    <Card title={t("profile.deleteBrand")}>
      <div className="flex flex-wrap items-center justify-between gap-3">
        <span className="min-w-0 truncate font-medium">{name}</span>
        <Button
          variant="outline"
          size="dash"
          className="text-destructive max-md:w-full"
          onClick={() => setOpen(true)}
        >
          {t("profile.deleteBrand")}
        </Button>
      </div>
      <ConfirmDialog
        open={open}
        onOpenChange={setOpen}
        title={t("profile.deleteBrandConfirm")}
        confirmLabel={t("profile.deleteBrand")}
        destructive
        typeToConfirm={name}
        onConfirm={() =>
          remove.mutateAsync().catch((e: unknown) => {
            onError(e);
            throw e;
          })
        }
      >
        <p className="m-0 text-muted-foreground">{t("profile.deleteBrandWhat")}</p>
      </ConfirmDialog>
    </Card>
  );
}

/** The brand's public address with "copy" and "open". */
function PublicPageCard({ slug }: { slug: string }) {
  const { t } = useT();
  const te = useTranslations("errors");
  const locale = useLocale();
  const path = `/brands/${slug}`;
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(`${window.location.origin}/${locale}${path}`);
      toast.success(t("listings.linkCopied"));
    } catch {
      toast.error(te("unknown"));
    }
  };
  return (
    <Card title={t("profile.publicPage")}>
      <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
        <span className="min-w-0 flex-1 [overflow-wrap:anywhere] text-muted-foreground">
          {new URL(env.siteUrl).host}/{locale}
          <span className="font-medium text-foreground">{path}</span>
        </span>
        <div className="flex gap-2 max-md:w-full [&>*]:max-md:flex-1">
          <Button type="button" variant="outline" size="dash" onClick={copy}>
            <CopyIcon className="size-4" />
            {t("profile.copy")}
          </Button>
          <Button
            variant="outline"
            size="dash"
            nativeButton={false}
            render={<Link href={path} target="_blank" />}
          >
            <SquareArrowRightUpIcon className="size-4" />
            {t("profile.open")}
          </Button>
        </div>
      </div>
    </Card>
  );
}

/** Explicit info icon (design rules: no helper text, a tooltip only on an info icon). Tap on phones. */
function InfoTip({ text }: { text: string }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  return (
    <Tooltip open={open} onOpenChange={setOpen}>
      <TooltipTrigger
        render={
          <button
            type="button"
            aria-describedby={open ? id : undefined}
            aria-label={text}
            onClick={() => setOpen((o) => !o)}
            className="relative inline-flex size-4 items-center justify-center rounded-full text-muted-foreground outline-none hover:text-foreground focus-visible:ring-2 focus-visible:ring-ring/40 max-md:after:absolute max-md:after:-inset-3.5 max-md:after:content-['']"
          />
        }
      >
        <InfoCircleIcon className="size-4" />
      </TooltipTrigger>
      <TooltipContent id={id}>{text}</TooltipContent>
    </Tooltip>
  );
}

export function ProfileSkeleton() {
  const { t } = useT();
  return (
    <>
      <PageHeader title={t("nav.profile")} />
      {[224, 132, 64].map((h) => (
        <Card key={h}>
          <Skeleton className="h-4 w-32 rounded-full" />
          <Skeleton className="w-full max-w-3xl rounded-2xl" style={{ height: h }} />
        </Card>
      ))}
    </>
  );
}
