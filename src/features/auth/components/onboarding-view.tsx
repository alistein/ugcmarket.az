"use client";

import { Megaphone01Icon, UserStar01Icon } from "@hugeicons/core-free-icons";
import { HugeiconsIcon } from "@hugeicons/react";
import { useSearchParams } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useState } from "react";
import { LoadingState } from "@/components/shared/loading-state";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";
import { meKeys, useMe, useSetRole } from "@/features/me/hooks";
import { InviteOffer } from "@/features/team/components/invite-offer";
import { useMyInvites } from "@/features/team/hooks";
import { useRouter } from "@/i18n/navigation";
import { homeFor, safeNext, stripLocale } from "@/lib/auth-routes";
import { cn } from "@/lib/utils";
import { OnboardingRole } from "@/schemas/auth";
import { useQueryClient } from "@tanstack/react-query";
import { ApiClientError } from "@/lib/api-client";
import { type AuthErrorKey } from "../errors";
import { useSignOut } from "../hooks";
import { AccountBlocked } from "./account-blocked";
import { AUTH_ACTION, AuthCard, FormError, SubmitButton } from "./auth-ui";

const OPTIONS = [
  { value: "brand", icon: Megaphone01Icon, tint: "bg-sun text-sun-ink" },
  { value: "creator", icon: UserStar01Icon, tint: "bg-mint text-mint-ink" },
] as const;

/** Title, two role cards and the button, at the AuthCard's sizes. */
function OnboardingSkeleton() {
  return (
    <LoadingState className="w-full">
      <Skeleton className="mb-10 h-5 w-16" />
      <Skeleton className="mx-auto h-10 w-64 max-w-full" />
      <Skeleton className="mx-auto mt-3 h-4 w-72 max-w-full" />
      <div className="mt-9 grid gap-3">
        <Skeleton className="h-[4.75rem] rounded-2xl" />
        <Skeleton className="h-[4.75rem] rounded-2xl" />
        <Skeleton className="mt-1 h-11 rounded-xl" />
      </div>
    </LoadingState>
  );
}

function LoadFailed({
  onRetry,
  onSignOut,
  leaving,
}: {
  onRetry: () => void;
  onSignOut: () => void;
  leaving: boolean;
}) {
  const t = useTranslations("auth");
  return (
    <AuthCard title={t("loadFailed.title")} subtitle={t("loadFailed.body")}>
      <div className="grid gap-3">
        <Button size="lg" className={AUTH_ACTION} onClick={onRetry}>
          {t("loadFailed.retry")}
        </Button>
        <Button size="lg" variant="outline" className={AUTH_ACTION} disabled={leaving} onClick={onSignOut}>
          {t("signOut")}
        </Button>
      </div>
    </AuthCard>
  );
}

/**
 * Post-auth router + role picker. Users with a role are sent home immediately, so every auth
 * flow can simply land here. The role is set once (API + set_my_role() in the DB);
 * an empty account can still switch it from the setup screens (SetupAccount).
 */
export function OnboardingView() {
  const t = useTranslations("auth");
  const params = useSearchParams();
  const router = useRouter();
  const { data: me, isPending: loading, isFetching, isError, refetch } = useMe();
  // Stale "signed out" (null) while refetching right after sign-in: wait for the real answer.
  const isPending = loading || (!me && isFetching);
  // No answer is not "signed out": going to /login would bounce straight back here (the proxy still
  // sees the session) and loop.
  const failed = isError && !me;
  const setRole = useSetRole();
  const qc = useQueryClient();
  const signOut = useSignOut();
  const [role, setRoleChoice] = useState<OnboardingRole | null>(
    OnboardingRole.safeParse(params.get("role")).data ?? null,
  );
  const [error, setError] = useState<AuthErrorKey | null>(null);
  // Where the user was heading before auth (e.g. a listing). Every sign-in passes through here
  // first, so nobody reaches it without a role.
  const next = safeNext(params.get("next"), "");
  const toInvite = !!next && stripLocale(next).startsWith("/invite/");
  // A coworker who arrived without the invite link: offer the invite before the role pick, since a
  // creator cannot join a brand.
  const picking = !!me && !me.role && me.status !== "blocked" && !toInvite;
  const invites = useMyInvites(picking ? me.id : null);
  const [skipInvites, setSkipInvites] = useState(false);

  useEffect(() => {
    if (isPending || failed) return;
    if (!me)
      router.replace({
        pathname: "/login",
        query: { next: `${window.location.pathname}${window.location.search}` },
      });
    // An invited coworker gets the role from the invite: no role pick, straight back to the invite page.
    else if (!me.role && me.status !== "blocked" && toInvite) router.replace(stripLocale(next));
    else if (me.role && me.status !== "blocked") {
      if (next) router.replace(stripLocale(next));
      // Everyone lands on their own home. For creators /me leads to their page at /@handle
      // with the "finish your profile" card, or to the setup form when there is no profile yet (founder, 2026-11-25).
      else router.replace(homeFor(me.role));
    }
  }, [me, isPending, failed, router, next, toInvite]);

  if (me?.status === "blocked") return <AccountBlocked />;
  if (failed && !isPending)
    return (
      <LoadFailed
        onRetry={() => void refetch()}
        onSignOut={() => signOut.mutate()}
        leaving={signOut.isPending}
      />
    );
  if (isPending || !me || me.role || toInvite || invites.isPending) return <OnboardingSkeleton />;

  const submit = (e: React.FormEvent) => {
    e.preventDefault();
    // One request per choice: ignore extra submits (double tap, Enter) while it's in flight.
    if (!role || setRole.isPending || setRole.isSuccess) return;
    setError(null);
    setRole.mutate(role, {
      onSuccess: () => router.replace(next ? stripLocale(next) : homeFor(role)),
      onError: (err) => {
        // 409 role_already_set → another tab already chose; refetching `me` routes us home.
        if (err instanceof ApiClientError && err.status === 409)
          void qc.invalidateQueries({ queryKey: meKeys.all });
        else setError(err instanceof ApiClientError && err.status === 0 ? "network" : "unknown");
      },
    });
  };

  const footer = (
    <span className="inline-flex flex-wrap items-center justify-center gap-x-2">
      {me.email && t("onboarding.signedInAs", { email: me.email })}
      <Button
        variant="link"
        size="sm"
        className="px-0"
        disabled={signOut.isPending}
        onClick={() => signOut.mutate()}
      >
        {t("signOut")}
      </Button>
    </span>
  );
  if (invites.data?.length && !skipInvites)
    return (
      <InviteOffer
        invites={invites.data}
        name={me.full_name}
        footer={footer}
        onSkip={() => setSkipInvites(true)}
      />
    );

  return (
    <AuthCard title={t("onboarding.title")} subtitle={t("onboarding.subtitle")} footer={footer}>
      <form onSubmit={submit} className="grid gap-4">
        <fieldset className="grid gap-3">
          <legend className="sr-only">{t("onboarding.title")}</legend>
          {OPTIONS.map((o) => (
            <label
              key={o.value}
              className={cn(
                "flex cursor-pointer items-center gap-4 rounded-2xl bg-muted p-4 ring-2 ring-transparent transition-[background-color,box-shadow] duration-150 select-none",
                "has-checked:bg-card has-checked:shadow-(--shadow-soft) has-checked:ring-primary has-focus-visible:ring-ring/40",
              )}
            >
              <input
                type="radio"
                name="role"
                value={o.value}
                checked={role === o.value}
                onChange={() => setRoleChoice(o.value)}
                className="sr-only"
              />
              <span className={cn("flex size-11 shrink-0 items-center justify-center rounded-full", o.tint)}>
                <HugeiconsIcon icon={o.icon} strokeWidth={2} className="size-5" />
              </span>
              <span className="grid gap-0.5">
                <span className="font-medium">{t(`onboarding.${o.value}.title`)}</span>
                <span className="text-sm text-muted-foreground">{t(`onboarding.${o.value}.body`)}</span>
              </span>
            </label>
          ))}
        </fieldset>
        <FormError error={error} />
        <SubmitButton disabled={!role} pending={setRole.isPending || setRole.isSuccess}>
          {t("onboarding.continue")}
        </SubmitButton>
      </form>
    </AuthCard>
  );
}
