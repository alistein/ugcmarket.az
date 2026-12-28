"use client";

import { useLocale, useTranslations } from "next-intl";
import { useState } from "react";
import { Avatar } from "@/components/dashboard/avatar";
import { useT } from "@/components/dashboard/i18n";
import { LanguageSwitch } from "@/components/dashboard/language-switch";
import { Logo } from "@/components/shared/logo";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Skeleton } from "@/components/ui/skeleton";
import { useSignOut } from "@/features/auth/hooks";
import { useMe } from "@/features/me/hooks";
import { Link } from "@/i18n/navigation";
import { ApiClientError } from "@/lib/api-client";
import { PersonName } from "@/schemas";
import { useAcceptInvite, useInvitePreview } from "../hooks";

/**
 * /invite/<token> (wiki decisions/brand-dashboard, "Invite flow"): the brand that invites, and one
 * button. Signed out: sign in or sign up with the invited e-mail, then come back here. Outside the
 * dashboard shell, with its look (the admin sign-in screen).
 */
export function InviteView({ token }: { token: string }) {
  const { t } = useT();
  const te = useTranslations();
  const locale = useLocale();
  const invite = useInvitePreview(token);
  const { data: me, isPending: meLoading, isFetching } = useMe();
  const accept = useAcceptInvite(token);
  const [nameError, setNameError] = useState(false);
  // A cached "signed out" that is being refetched is not an answer yet (right after sign-in).
  const mePending = meLoading || (!me && isFetching);
  const next = `/${locale}/invite/${token}`;
  // The usual reason to sign out here is a wrong account: come back to the invite with the right one.
  const signOut = useSignOut(next);
  const i = invite.data;
  const problem =
    accept.error instanceof ApiClientError && te.has(accept.error.message as never)
      ? te(accept.error.message as never)
      : accept.isError
        ? te("errors.unknown")
        : null;

  return (
    <div className="dashboard flex min-h-dvh flex-col bg-canvas pr-[env(safe-area-inset-right,0px)] pl-[env(safe-area-inset-left,0px)] text-foreground">
      <div className="flex justify-end p-4 pt-[max(1rem,env(safe-area-inset-top,0px))]">
        <LanguageSwitch />
      </div>
      <main className="flex flex-1 items-center justify-center px-4 pb-16">
        <div className="flex w-full max-w-[380px] flex-col gap-6">
          <Logo />
          <div className="flex flex-col gap-5 rounded-[22px] bg-card px-6 pt-6 pb-6 shadow-card">
            {invite.isPending ? (
              <div className="flex flex-col gap-4" aria-hidden="true">
                <Skeleton className="size-12 rounded-[14px]" />
                <Skeleton className="h-6 w-56 max-w-full rounded-full" />
                <Skeleton className="h-4 w-40 rounded-full" />
                <Skeleton className="h-11 w-full rounded-full" />
              </div>
            ) : !i ? (
              <Closed title={t("invite.notFound")} />
            ) : i.state !== "valid" ? (
              <Closed title={t(`invite.${i.state}`)} brand={i.brand_name} />
            ) : (
              <div className="flex content-in flex-col gap-5">
                <Avatar name={i.brand_name} kind="brand" src={i.logo_url} size={48} />
                <div className="flex flex-col gap-1.5">
                  <h1 className="m-0 text-xl leading-tight font-semibold tracking-[-0.02em] text-balance [overflow-wrap:anywhere]">
                    {t("invite.title", { brand: i.brand_name })}
                  </h1>
                  <p className="m-0 [overflow-wrap:anywhere] text-muted-foreground">
                    {t("invite.for", { email: i.email })} · {t(`team.role.${i.role}`)}
                  </p>
                </div>
                {mePending ? (
                  <Skeleton className="h-11 w-full rounded-full" aria-hidden="true" />
                ) : me ? (
                  <div className="flex flex-col gap-3">
                    {/* The person joins under their own name: the team sees them by it, not by the brand. */}
                    <form
                      noValidate
                      className="flex flex-col gap-3"
                      onSubmit={(e) => {
                        e.preventDefault();
                        const name = PersonName.safeParse(new FormData(e.currentTarget).get("full_name"));
                        if (!name.success) return setNameError(true);
                        accept.mutate(name.data);
                      }}
                    >
                      <div className="flex flex-col gap-1.5">
                        <Label htmlFor="invite-name">{t("invite.name")}</Label>
                        <Input
                          id="invite-name"
                          name="full_name"
                          autoComplete="name"
                          maxLength={80}
                          defaultValue={me.full_name ?? ""}
                          placeholder={t("invite.namePh")}
                          aria-invalid={nameError || undefined}
                          onChange={() => setNameError(false)}
                          className="h-11"
                        />
                        {nameError && (
                          <p role="alert" className="m-0 text-[13px] text-destructive">
                            {te("validation.required")}
                          </p>
                        )}
                      </div>
                      <Button
                        type="submit"
                        size="lg"
                        className="w-full max-md:h-11"
                        disabled={accept.isPending || accept.isSuccess}
                      >
                        {t("invite.join")}
                      </Button>
                    </form>
                    {problem && (
                      <p role="alert" className="m-0 text-[13px] text-destructive">
                        {problem}
                      </p>
                    )}
                    <p className="m-0 flex flex-wrap items-center gap-x-2 text-[13px] text-muted-foreground">
                      <span className="[overflow-wrap:anywhere]">{me.email}</span>
                      <button
                        type="button"
                        className="font-medium text-foreground hover:underline max-md:min-h-11"
                        disabled={signOut.isPending}
                        onClick={() => signOut.mutate()}
                      >
                        {t("nav.signOut")}
                      </button>
                    </p>
                  </div>
                ) : (
                  <div className="flex flex-col gap-2.5">
                    <Button
                      size="lg"
                      className="w-full max-md:h-11"
                      nativeButton={false}
                      render={<Link href={{ pathname: "/signup", query: { next } }} />}
                    >
                      {t("invite.signUp")}
                    </Button>
                    <Button
                      size="lg"
                      variant="outline"
                      className="w-full max-md:h-11"
                      nativeButton={false}
                      render={<Link href={{ pathname: "/login", query: { next } }} />}
                    >
                      {t("invite.signIn")}
                    </Button>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

/** The link does not work any more (or never did): say which, and where to go. */
function Closed({ title, brand }: { title: string; brand?: string }) {
  const { t } = useT();
  return (
    <div className="flex content-in flex-col gap-4">
      <div className="flex flex-col gap-1.5">
        <h1 className="m-0 text-xl leading-tight font-semibold tracking-[-0.02em] text-balance">{title}</h1>
        {brand && <p className="m-0 [overflow-wrap:anywhere] text-muted-foreground">{brand}</p>}
      </div>
      <Button
        size="lg"
        variant="outline"
        className="w-full max-md:h-11"
        nativeButton={false}
        render={<Link href="/" />}
      >
        {t("invite.home")}
      </Button>
    </div>
  );
}
