"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { Delete02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Field } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SheetFooter } from "@/components/ui/sheet";
import { ApiClientError } from "@/lib/api-client";
import { sortVideos } from "@/lib/portfolio";
import { type Portfolio, type PortfolioBrand, PortfolioBrandInput, PortfolioBrandUpdate } from "@/schemas";
import {
  useAddPortfolioBrand,
  useErrorText,
  useRemovePortfolioBrand,
  useUpdatePortfolioBrand,
} from "../hooks";
import { Confirm, FORM_BODY, FormSheet, SubmitButton, useNewVideos, VideoPicker } from "./owner-parts";

/** A brand the creator worked with: added by its Instagram link, then the videos made for it. */
export function BrandSheet({
  portfolio,
  brand,
  videoId,
  onAdded,
  open,
  onClose,
}: {
  portfolio: Portfolio;
  /** Omitted: a new one. */
  brand?: PortfolioBrand;
  /** A new one, added for this video: it starts chosen. */
  videoId?: string;
  onAdded?: (brandId: string, itemIds: string[]) => void;
  open: boolean;
  onClose: () => void;
}) {
  const t = useTranslations("portfolio.owner");
  return (
    <FormSheet open={open} onClose={onClose} title={brand ? t("editBrand") : t("addBrand")}>
      {brand ? (
        <EditBrand portfolio={portfolio} brand={brand} onDone={onClose} />
      ) : (
        <AddBrand portfolio={portfolio} videoId={videoId} onAdded={onAdded} onDone={onClose} />
      )}
    </FormSheet>
  );
}

/** Problems with the link itself: said under the field, not in a toast. */
const LINK_ERRORS = new Set(["portfolio_brand_self", "portfolio_brand_exists", "lookup_not_found"]);

function AddBrand({
  portfolio,
  videoId,
  onAdded,
  onDone,
}: Pick<React.ComponentProps<typeof BrandSheet>, "portfolio" | "videoId" | "onAdded"> & {
  onDone: () => void;
}) {
  const t = useTranslations("portfolio.owner");
  const errorText = useErrorText();
  const add = useAddPortfolioBrand();
  const form = useForm<PortfolioBrandInput>({
    resolver: zodResolver(PortfolioBrandInput) as never,
    defaultValues: { instagram: "", item_ids: videoId ? [videoId] : [] },
  });
  const added = useNewVideos((id) => form.setValue("item_ids", [...(form.getValues("item_ids") ?? []), id]));
  const submit = form.handleSubmit(async (values) => {
    if (!(await added.settled())) return;
    const v = { ...values, item_ids: form.getValues("item_ids") };
    add.mutate(v, {
      onSuccess: (r) => {
        toast.success(t("brandAdded"));
        onAdded?.(r.brand_id, v.item_ids ?? []);
        onDone();
      },
      onError: (e) => {
        if (e instanceof ApiClientError && LINK_ERRORS.has(e.code))
          form.setError("instagram", { message: e.message }, { shouldFocus: true });
        else toast.error(errorText(e));
      },
    });
  });
  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className={FORM_BODY}>
        <Field
          label={t("brandLink")}
          error={form.formState.errors.instagram}
          hint={add.isPending ? t("brandChecking") : t("brandHint")}
        >
          {(a) => (
            <Input
              {...a}
              {...form.register("instagram")}
              inputMode="url"
              autoCapitalize="none"
              autoCorrect="off"
              spellCheck={false}
              placeholder="https://www.instagram.com/…"
            />
          )}
        </Field>
        <Videos form={form as never} portfolio={portfolio} added={added} />
      </div>
      <SheetFooter className="pt-3">
        <SubmitButton pending={form.formState.isSubmitting || add.isPending}>{t("addBrand")}</SubmitButton>
      </SheetFooter>
    </form>
  );
}

function EditBrand({
  portfolio: p,
  brand,
  onDone,
}: {
  portfolio: Portfolio;
  brand: PortfolioBrand;
  onDone: () => void;
}) {
  const t = useTranslations("portfolio.owner");
  const errorText = useErrorText();
  const update = useUpdatePortfolioBrand();
  const remove = useRemovePortfolioBrand();
  const [confirm, setConfirm] = useState(false);
  const form = useForm<PortfolioBrandUpdate>({
    resolver: zodResolver(PortfolioBrandUpdate) as never,
    defaultValues: {
      name: brand.name,
      item_ids: p.videos.filter((v) => v.brand_ids.includes(brand.id)).map((v) => v.id),
    },
  });
  const onError = (e: unknown) => void toast.error(errorText(e));
  const added = useNewVideos((id) => form.setValue("item_ids", [...(form.getValues("item_ids") ?? []), id]));
  const submit = form.handleSubmit(async (values) => {
    if (!(await added.settled())) return;
    const v = { ...values, item_ids: form.getValues("item_ids") };
    update.mutate(
      { id: brand.id, ...v },
      {
        onSuccess: () => {
          toast.success(t("saved"));
          onDone();
        },
        onError,
      },
    );
  });
  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className={FORM_BODY}>
        <Field label={t("brandName")} error={form.formState.errors.name}>
          {(a) => <Input {...a} {...form.register("name")} maxLength={80} />}
        </Field>
        <Videos form={form as never} portfolio={p} added={added} />
        <Button type="button" variant="destructive" className="w-fit" onClick={() => setConfirm(true)}>
          <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} data-icon="inline-start" />
          {t("removeBrand")}
        </Button>
      </div>
      <SheetFooter className="pt-3">
        <SubmitButton pending={form.formState.isSubmitting || update.isPending}>{t("save")}</SubmitButton>
      </SheetFooter>
      <Confirm
        open={confirm}
        onOpenChange={setConfirm}
        title={t("removeBrandTitle", { name: brand.name })}
        body={t("removeBrandBody")}
        pending={remove.isPending}
        onConfirm={() =>
          remove.mutate(brand.id, {
            onSuccess: () => {
              setConfirm(false);
              onDone();
            },
            onError,
          })
        }
      />
    </form>
  );
}

function Videos({
  form,
  portfolio: p,
  added,
}: {
  form: ReturnType<typeof useForm<{ item_ids?: string[] }>>;
  portfolio: Portfolio;
  added: ReturnType<typeof useNewVideos>;
}) {
  const t = useTranslations("portfolio.owner");
  return (
    <div className="grid gap-2">
      <p className="text-sm font-medium">{t("brandVideos")}</p>
      {p.videos.length > 0 && <p className="-mt-1 text-muted-foreground">{t("brandVideosHint")}</p>}
      <Controller
        control={form.control}
        name="item_ids"
        render={({ field }) => (
          <VideoPicker
            videos={sortVideos(p.videos)}
            value={field.value ?? []}
            onChange={field.onChange}
            added={added}
          />
        )}
      />
    </div>
  );
}
