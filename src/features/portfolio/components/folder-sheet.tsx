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
import { Textarea } from "@/components/ui/textarea";
import { sortVideos } from "@/lib/portfolio";
import { FolderInput, type Portfolio, type PortfolioFolder } from "@/schemas";
import { useCreateFolder, useDeleteFolder, useErrorText, useUpdateFolder } from "../hooks";
import { Confirm, FORM_BODY, FormSheet, SubmitButton, useNewVideos, VideoPicker } from "./owner-parts";

/** "Yeni portfolio", or one that exists: its name (and so its link), a line about it and its videos. */
export function FolderSheet({
  portfolio,
  folder,
  open,
  onClose,
  onSaved,
  onDeleted,
}: {
  portfolio: Portfolio;
  /** Omitted: a new one. */
  folder?: PortfolioFolder;
  open: boolean;
  onClose: () => void;
  /** Its link may have changed with its name. */
  onSaved?: (folder: PortfolioFolder) => void;
  onDeleted?: () => void;
}) {
  const t = useTranslations("portfolio.owner");
  return (
    <FormSheet
      open={open}
      onClose={onClose}
      title={folder ? t("editFolder") : t("newFolder")}
      body={folder ? undefined : t("newFolderBody")}
    >
      <FolderForm
        portfolio={portfolio}
        folder={folder}
        onSaved={(saved) => {
          onClose();
          if (saved) onSaved?.(saved);
        }}
        onDeleted={() => {
          onClose();
          onDeleted?.();
        }}
      />
    </FormSheet>
  );
}

function FolderForm({
  portfolio: p,
  folder,
  onSaved,
  onDeleted,
}: {
  portfolio: Portfolio;
  folder?: PortfolioFolder;
  onSaved: (folder: PortfolioFolder | undefined) => void;
  onDeleted: () => void;
}) {
  const t = useTranslations("portfolio.owner");
  const errorText = useErrorText();
  const create = useCreateFolder();
  const update = useUpdateFolder();
  const [confirm, setConfirm] = useState(false);
  const form = useForm<FolderInput>({
    resolver: zodResolver(FolderInput) as never,
    defaultValues: {
      name: folder?.name ?? "",
      description: folder?.description ?? "",
      item_ids: folder?.item_ids ?? [],
    },
  });
  const added = useNewVideos((id) => form.setValue("item_ids", [...(form.getValues("item_ids") ?? []), id]));
  const onError = (e: unknown) => void toast.error(errorText(e));
  const submit = form.handleSubmit(async (values) => {
    if (!(await added.settled())) return;
    const v = { ...values, item_ids: form.getValues("item_ids") };
    if (folder)
      update.mutate(
        { id: folder.id, ...v },
        {
          onSuccess: (fresh) => {
            toast.success(t("saved"));
            onSaved(fresh.folders.find((f) => f.id === folder.id));
          },
          onError,
        },
      );
    else
      create.mutate(v, {
        onSuccess: (r) => {
          toast.success(t("created"));
          onSaved(r.portfolio.folders.find((f) => f.id === r.folder_id));
        },
        onError,
      });
  });

  return (
    <form noValidate onSubmit={submit} className="flex min-h-0 flex-1 flex-col">
      <div className={FORM_BODY}>
        <Field label={t("name")} error={form.formState.errors.name} hint={folder ? t("nameHint") : undefined}>
          {(a) => <Input {...a} {...form.register("name")} placeholder={t("namePh")} maxLength={40} />}
        </Field>
        <Field label={t("description")} error={form.formState.errors.description}>
          {(a) => (
            <Textarea
              {...a}
              {...form.register("description")}
              placeholder={t("descriptionPh")}
              maxLength={200}
              rows={2}
            />
          )}
        </Field>
        <div className="grid gap-2">
          <p className="text-sm font-medium">{t("pickVideos")}</p>
          {p.videos.length > 0 && <p className="-mt-1 text-muted-foreground">{t("pickHint")}</p>}
          <Controller
            control={form.control}
            name="item_ids"
            render={({ field }) => (
              <VideoPicker
                videos={sortVideos(p.videos)}
                value={field.value ?? []}
                onChange={field.onChange}
                ordered
                added={added}
                // Saving this form puts it in the folder.
                folderIds={[]}
              />
            )}
          />
        </div>
        {folder && (
          <Button type="button" variant="destructive" className="w-fit" onClick={() => setConfirm(true)}>
            <HugeiconsIcon icon={Delete02Icon} strokeWidth={2} data-icon="inline-start" />
            {t("deleteFolder")}
          </Button>
        )}
      </div>
      <SheetFooter className="pt-3">
        <SubmitButton pending={form.formState.isSubmitting || create.isPending || update.isPending}>
          {folder ? t("save") : t("create")}
        </SubmitButton>
      </SheetFooter>
      {folder && (
        <DeleteFolder
          folder={folder}
          open={confirm}
          onClose={() => setConfirm(false)}
          onDeleted={onDeleted}
        />
      )}
    </form>
  );
}

/** Asks first, then deletes the folder and its link. The videos stay on the page. */
export function DeleteFolder({
  folder,
  open,
  onClose,
  onDeleted,
}: {
  folder: Pick<PortfolioFolder, "id" | "name">;
  open: boolean;
  onClose: () => void;
  onDeleted?: () => void;
}) {
  const t = useTranslations("portfolio.owner");
  const errorText = useErrorText();
  const remove = useDeleteFolder();
  return (
    <Confirm
      open={open}
      onOpenChange={(o) => !o && onClose()}
      title={t("deleteFolderTitle", { name: folder.name })}
      body={t("deleteFolderBody")}
      pending={remove.isPending}
      onConfirm={() =>
        remove.mutate(folder.id, {
          onSuccess: () => {
            toast.success(t("folderDeleted"));
            onClose();
            onDeleted?.();
          },
          onError: (e) => {
            toast.error(errorText(e));
            onClose();
          },
        })
      }
    />
  );
}
