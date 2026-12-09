"use client";

import { Download04Icon, Share08Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { zodResolver } from "@hookform/resolvers/zod";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm } from "react-hook-form";
import { Field } from "@/components/shared/form-field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { toLocale } from "@/i18n/routing";
import { SEO_CATEGORIES } from "@/lib/seo";
import { cn } from "@/lib/utils";
import { ENABLED_PRICE_FORMATS, type MediaKitForm, MediaKitInput } from "@/schemas";
import { useMediaKitImage } from "../hooks";
import { toolCard } from "./tool-shell";

const MAX_CATEGORIES = 3;

/**
 * Media kit maker: a short form on the left, the finished PNG on the right (below on phones).
 * The image is drawn on the server (/api/tools/media-kit); nothing is saved.
 */
export function MediaKitMaker() {
  const t = useTranslations("tools.mediaKit");
  const tc = useTranslations("taxonomy.categories");
  const locale = toLocale(useLocale());
  const make = useMediaKitImage();
  const [url, setUrl] = useState<string | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [canShare, setCanShare] = useState(false);
  const result = useRef<HTMLDivElement>(null);

  // One object URL at a time; freed when replaced or when the page goes.
  useEffect(() => () => void (url && URL.revokeObjectURL(url)), [url]);

  // Phones: a new image lands under the form, out of view.
  useEffect(() => {
    if (url && window.matchMedia("(max-width: 1023px)").matches)
      result.current?.scrollIntoView({ block: "start" });
  }, [url]);

  const form = useForm<MediaKitForm, unknown, MediaKitInput>({
    resolver: zodResolver(MediaKitInput),
    defaultValues: {
      name: "",
      handle: "",
      city: "",
      categories: [],
      followers: "",
      avg_views: "",
      about: "",
      prices: { reels: "", stories: "", post: "" },
      locale,
    },
  });
  const { errors } = form.formState;

  const onSubmit = form.handleSubmit((values) =>
    make.mutate(
      { ...values, locale },
      {
        onSuccess: (blob) => {
          setUrl(URL.createObjectURL(blob));
          const f = new File([blob], `media-kit-${values.handle}.png`, { type: "image/png" });
          setFile(f);
          setCanShare(!!navigator.canShare?.({ files: [f] }));
        },
      },
    ),
  );

  return (
    <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_minmax(0,26rem)]">
      <form onSubmit={onSubmit} noValidate className={cn(toolCard, "grid gap-5 p-5 sm:p-8")}>
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label={t("fields.name")} error={errors.name} required>
            {(p) => <Input {...p} {...form.register("name")} autoComplete="name" />}
          </Field>
          <Field label={t("fields.handle")} error={errors.handle} required>
            {(p) => (
              <Input
                {...p}
                {...form.register("handle")}
                placeholder="@"
                autoCapitalize="none"
                spellCheck={false}
              />
            )}
          </Field>
          <Field label={t("fields.followers")} error={errors.followers} required>
            {(p) => <Input {...p} {...form.register("followers")} inputMode="numeric" />}
          </Field>
          <Field label={t("fields.avgViews")} error={errors.avg_views}>
            {(p) => <Input {...p} {...form.register("avg_views")} inputMode="numeric" />}
          </Field>
          <Field label={t("fields.city")} error={errors.city} className="sm:col-span-2">
            {(p) => <Input {...p} {...form.register("city")} autoComplete="address-level2" />}
          </Field>
        </div>

        <Controller
          control={form.control}
          name="categories"
          render={({ field }) => {
            const value = field.value ?? [];
            return (
              <fieldset className="grid gap-2">
                <legend className="mb-2 text-sm font-medium">{t("fields.categories")}</legend>
                <div className="flex flex-wrap gap-2">
                  {SEO_CATEGORIES.map((c) => {
                    const on = value.includes(c);
                    const full = !on && value.length >= MAX_CATEGORIES;
                    return (
                      <button
                        key={c}
                        type="button"
                        aria-pressed={on}
                        disabled={full}
                        onClick={() => field.onChange(on ? value.filter((v) => v !== c) : [...value, c])}
                        className={cn(
                          "h-8 rounded-full px-3 text-sm transition-colors outline-none focus-visible:ring-4 focus-visible:ring-ring/25 disabled:opacity-40",
                          on ? "bg-foreground text-background" : "bg-muted hover:text-foreground",
                        )}
                      >
                        {tc(c)}
                      </button>
                    );
                  })}
                </div>
              </fieldset>
            );
          }}
        />

        <Field label={t("fields.about")} error={errors.about}>
          {(p) => <Textarea {...p} {...form.register("about")} maxLength={140} rows={2} />}
        </Field>

        <fieldset className="grid gap-2">
          <legend className="mb-2 text-sm font-medium">{t("fields.prices")}</legend>
          <div className="grid grid-cols-3 gap-3">
            {ENABLED_PRICE_FORMATS.map((f) => (
              <Field key={f} label={t(`image.formats.${f}`)} error={errors.prices?.[f]}>
                {(p) => (
                  <div className="relative">
                    <Input {...p} {...form.register(`prices.${f}`)} inputMode="numeric" className="pr-12" />
                    <span className="pointer-events-none absolute inset-y-0 right-3.5 flex items-center text-sm text-muted-foreground">
                      AZN
                    </span>
                  </div>
                )}
              </Field>
            ))}
          </div>
        </fieldset>

        <div className="flex flex-wrap items-center gap-3 pt-1">
          <Button type="submit" size="lg" disabled={make.isPending}>
            {make.isPending ? t("making") : url ? t("remake") : t("make")}
          </Button>
          {make.isError && <p className="text-sm text-destructive">{t("failed")}</p>}
        </div>
      </form>

      <div ref={result} className="scroll-mt-4 lg:sticky lg:top-6">
        {url ? (
          <div className="space-y-3">
            {/* eslint-disable-next-line @next/next/no-img-element -- a local blob, nothing to optimise */}
            <img
              src={url}
              alt={t("previewAlt")}
              width={1080}
              height={1350}
              className="h-auto w-full rounded-[1.5rem] shadow-(--shadow-float) ring-1 ring-foreground/[0.06]"
            />
            <div className="flex gap-2">
              <Button
                size="lg"
                variant="outline"
                className="flex-1"
                nativeButton={false}
                render={<a href={url} download={file?.name ?? "media-kit.png"} />}
              >
                <HugeiconsIcon icon={Download04Icon} strokeWidth={2} data-icon="inline-start" />
                {t("download")}
              </Button>
              {canShare && (
                <Button
                  size="lg"
                  variant="outline"
                  className="flex-1"
                  onClick={() => navigator.share({ files: [file!] }).catch(() => {})}
                >
                  <HugeiconsIcon icon={Share08Icon} strokeWidth={2} data-icon="inline-start" />
                  {t("share")}
                </Button>
              )}
            </div>
          </div>
        ) : (
          <div className="flex aspect-[4/5] w-full items-center justify-center rounded-[1.5rem] border-2 border-dashed border-border px-8 text-center text-sm text-muted-foreground">
            {t("previewEmpty")}
          </div>
        )}
      </div>
    </div>
  );
}
