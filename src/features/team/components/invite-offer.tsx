"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { useForm } from "react-hook-form";
import { NamedAvatar } from "@/components/shared/named-avatar";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { AuthCard, Field, SubmitButton } from "@/features/auth/components/auth-ui";
import { ApiClientError } from "@/lib/api-client";
import { cn } from "@/lib/utils";
import { PersonNameInput } from "@/schemas";
import { type MyInvite, useAcceptMyInvite } from "../hooks";

/**
 * Onboarding, before the role pick: a brand invited this e-mail, and the person arrived without the link
 * (a code, Google, another tab). Joining sets the role; "no" goes on to the role pick.
 */
export function InviteOffer({
  invites,
  name,
  footer,
  onSkip,
}: {
  invites: MyInvite[];
  name: string | null;
  footer: React.ReactNode;
  onSkip: () => void;
}) {
  const t = useTranslations("auth.inviteOffer");
  const ti = useTranslations("dashboard.invite");
  const tr = useTranslations();
  const [picked, setPicked] = useState<string | null>(null);
  const chosen = invites.find((i) => i.id === picked) ?? invites[0]!;
  const accept = useAcceptMyInvite();
  const form = useForm<PersonNameInput>({
    resolver: zodResolver(PersonNameInput),
    defaultValues: { full_name: name ?? "" },
  });
  const key = accept.error instanceof ApiClientError ? accept.error.message : "errors.unknown";
  const busy = accept.isPending || accept.isSuccess;

  return (
    <AuthCard
      title={invites.length === 1 ? ti("title", { brand: chosen.brand_name }) : t("titleMany")}
      subtitle={t("subtitle")}
      footer={footer}
    >
      <form
        noValidate
        className="grid gap-4"
        onSubmit={form.handleSubmit(({ full_name }) => accept.mutate({ id: chosen.id, full_name }))}
      >
        <fieldset className="grid gap-3" disabled={busy}>
          <legend className="sr-only">{t("titleMany")}</legend>
          {invites.map((i) => (
            <label
              key={i.id}
              className={cn(
                "flex items-center gap-4 rounded-2xl bg-muted p-4 ring-2 ring-transparent transition-[background-color,box-shadow] duration-150 select-none",
                invites.length > 1 &&
                  "cursor-pointer has-checked:bg-card has-checked:shadow-(--shadow-soft) has-checked:ring-primary has-focus-visible:ring-ring/40",
              )}
            >
              {invites.length > 1 && (
                <input
                  type="radio"
                  name="invite"
                  value={i.id}
                  checked={i.id === chosen.id}
                  onChange={() => setPicked(i.id)}
                  className="sr-only"
                />
              )}
              <NamedAvatar name={i.brand_name} src={i.logo_url} square className="size-11" />
              <span className="grid min-w-0 gap-0.5">
                <span className="font-medium [overflow-wrap:anywhere]">{i.brand_name}</span>
                <span className="text-sm text-muted-foreground">{tr(`dashboard.team.role.${i.role}`)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <Field label={ti("name")} error={form.formState.errors.full_name}>
          {(a) => (
            <Input
              {...a}
              {...form.register("full_name")}
              autoComplete="name"
              maxLength={80}
              placeholder={ti("namePh")}
            />
          )}
        </Field>
        {accept.isError && (
          <p role="alert" className="text-sm text-destructive">
            {tr.has(key as never) ? tr(key as never) : tr("errors.unknown")}
          </p>
        )}
        <SubmitButton pending={busy}>{ti("join")}</SubmitButton>
        <Button type="button" variant="link" size="sm" className="w-full" disabled={busy} onClick={onSkip}>
          {t("skip")}
        </Button>
      </form>
    </AuthCard>
  );
}
