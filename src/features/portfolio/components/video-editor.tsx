"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { ArrowLeft01Icon, Delete02Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { Field } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SheetFooter, SheetTitle } from "@/components/ui/sheet";
import { useRemovePortfolioItem } from "@/features/creators/hooks";
import { captionTitle } from "@/lib/portfolio";
import { isAutoFolder } from "@/lib/portfolio-folders";
import { type Portfolio, PortfolioItemUpdate, type PortfolioVideo } from "@/schemas";
import { useErrorText, useUpdatePortfolioItem } from "../hooks";
import { BrandSheet } from "./brand-sheet";
import { Confirm, FORM_BODY, SubmitButton, ToggleChips } from "./owner-parts";

/** The owner's side of a video: its name, the folders it shows in and the brands it was made for. */
export function VideoEditor({
  video: v,
  portfolio: p,
  onDone,
  onRemoved,
}: {
  video: PortfolioVideo;
  portfolio: Portfolio;
  onDone: () => void;
  onRemoved: () => void;
}) {
  const t = useTranslations("portfolio.owner");
  const errorText = useErrorText();
  const update = useUpdatePortfolioItem();
  const remove = useRemovePortfolioItem();
  const [confirm, setConfirm] = useState(false);
  const [addBrand, setAddBrand] = useState(false);
  // A brand UGCMarket knows about by itself can't be switched off: the collaboration happened.
  const brands = p.brands.filter((b) => b.editable || v.brand_ids.includes(b.id));
  // "Hamısı" and "Əməkdaşlıqlar" fill themselves.
  const folders = p.folders.filter((f) => !isAutoFolder(f));
  const form = useForm<PortfolioItemUpdate>({
    resolver: zodResolver(PortfolioItemUpdate) as never,
    defaultValues: {
      title: v.own_title ?? "",
      folder_ids: folders.filter((f) => f.item_ids.includes(v.id)).map((f) => f.id),
      brand_ids: brands.filter((b) => b.editable && v.brand_ids.includes(b.id)).map((b) => b.id),
    },
  });

  const submit = form.handleSubmit((values) =>
    update.mutate(
      // Before the database has folders and brands only the name can be saved.
      { id: v.id, ...(p.editable ? values : { title: values.title }) },
      {
        onSuccess: () => {
          toast.success(t("saved"));
          onDone();
        },
        onError: (e) => toast.error(errorText(e)),
      },
    ),
  );

  return (
    <>
      <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
        <div className="flex items-center gap-2 px-4 pt-4 pb-4">
          <Button type="button" variant="ghost" size="icon-lg" onClick={onDone} aria-label={t("cancel")}>
            <HugeiconsIcon icon={ArrowLeft01Icon} strokeWidth={2} className="size-5" />
          </Button>
          <SheetTitle className="text-lg font-semibold">{t("edit")}</SheetTitle>
        </div>
        <div className={FORM_BODY}>
          <Field label={t("videoTitle")} error={form.formState.errors.title} hint={t("videoTitleHint")}>
            {(a) => (
              // What it is called while the field is empty.
              <Input {...a} {...form.register("title")} placeholder={captionTitle(v.caption) ?? undefined} />
            )}
          </Field>
          {p.editable && (
            <>
              <Controller
                control={form.control}
                name="folder_ids"
                render={({ field }) => (
                  <ToggleChips
                    label={t("videoFolders")}
                    options={folders}
                    value={field.value ?? []}
                    onChange={field.onChange}
                  />
                )}
              />
              <Controller
                control={form.control}
                name="brand_ids"
                render={({ field }) => (
                  <ToggleChips
                    label={t("videoBrands")}
                    options={brands.map((b) => ({ id: b.id, name: b.name, fixed: !b.editable }))}
                    value={field.value ?? []}
                    onChange={field.onChange}
                    add={{ label: t("addBrand"), onClick: () => setAddBrand(true) }}
                  />
                )}
              />
            </>
          )}
          <Button type="button" variant="destructive" className="w-fit" onClick={() => setConfirm(true)}>
            <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} data-icon="inline-start" />
            {t("removeVideo")}
          </Button>
        </div>
        <SheetFooter className="pt-3">
          <SubmitButton pending={update.isPending}>{t("save")}</SubmitButton>
        </SheetFooter>
        <Confirm
          open={confirm}
          onOpenChange={setConfirm}
          title={t("removeVideoTitle")}
          body={t("removeVideoBody")}
          pending={remove.isPending}
          onConfirm={() =>
            remove.mutate(v.id, {
              onSuccess: () => {
                setConfirm(false);
                toast.success(t("videoRemoved"));
                onRemoved();
              },
              onError: (e) => toast.error(errorText(e)),
            })
          }
        />
      </form>
      {/* Outside the form: a submit inside it would also submit this one (React events pass through portals). */}
      <BrandSheet
        portfolio={p}
        videoId={v.id}
        open={addBrand}
        onClose={() => setAddBrand(false)}
        onAdded={(id, items) => {
          // Saving the video sends its brands: without this it would drop the new one.
          if (items.includes(v.id)) form.setValue("brand_ids", [...(form.getValues("brand_ids") ?? []), id]);
        }}
      />
    </>
  );
}
