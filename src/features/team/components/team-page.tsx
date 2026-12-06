"use client";

import { zodResolver } from "@hookform/resolvers/zod";
import { UserPlusIcon } from "@solar-icons/react/linear/user-plus";
import { useTranslations } from "next-intl";
import { useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { toast } from "sonner";
import { z } from "zod";
import { Avatar } from "@/components/dashboard/avatar";
import { Card } from "@/components/dashboard/card";
import { ConfirmDialog } from "@/components/dashboard/confirm-dialog";
import { type ColumnDef, DataTable, type MobileRow } from "@/components/dashboard/data-table";
import { DetailSheet } from "@/components/dashboard/detail-sheet";
import { formatAge, formatDate } from "@/components/dashboard/format";
import { useT } from "@/components/dashboard/i18n";
import { PageHeader } from "@/components/dashboard/page-header";
import { PhoneActionBar } from "@/components/dashboard/phone-action-bar";
import { SegmentedControl } from "@/components/dashboard/segmented-control";
import { SheetBody } from "@/components/dashboard/sheet-parts";
import { StatusPill } from "@/components/dashboard/status-pill";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogFooter, DialogTitle } from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { ApiClientError } from "@/lib/api-client";
import { useIsPhone } from "@/lib/use-is-phone";
import { useSheetHistory } from "@/lib/use-sheet-history";
import { useUrlState } from "@/lib/use-url-state";
import { BRAND_ROLES, type BrandRole, TeamInviteInput } from "@/schemas";
import {
  type TeamInvite,
  type TeamMember,
  useCancelInvite,
  useInviteMember,
  useRemoveMember,
  useResendInvite,
  useTeam,
  useUpdateMemberRole,
} from "../hooks";

const searchSchema = z.object({
  /** The open row: a member's account id or an invite id. */
  open: z.string().optional().catch(undefined),
  /** The invite dialog is open. */
  invite: z.literal("1").optional().catch(undefined),
});

type Row = ({ kind: "member" } & TeamMember) | ({ kind: "invite" } & TeamInvite);

function useToastError() {
  const te = useTranslations();
  return (e: unknown) => {
    const key = e instanceof ApiClientError ? e.message : "errors.unknown";
    toast.error(te.has(key as never) ? te(key as never) : te("errors.unknown"));
  };
}

/** A member is shown by their own name; an invite, or a member without a name yet, by the e-mail. */
const label = (r: Row) => (r.kind === "member" && r.name) || r.email || "–";

/**
 * /brand/team (wiki decisions/brand-dashboard, phase 4): who works in the brand and who is invited.
 * Owners invite, change roles and remove; members see the same table read-only.
 */
export function TeamPage() {
  const { t, lang } = useT();
  const phone = useIsPhone();
  const [search, set] = useUrlState(searchSchema);
  const team = useTeam();
  const sheet = useSheetHistory();
  const owner = team.data?.role === "owner";

  const rows = useMemo<Row[] | undefined>(
    () =>
      team.data && [
        ...team.data.members.map((m) => ({ kind: "member" as const, ...m })),
        ...team.data.invites.map((i) => ({ kind: "invite" as const, ...i })),
      ],
    [team.data],
  );
  const opened = search.open ? rows?.find((r) => r.id === search.open) : undefined;

  const columns = useMemo<ColumnDef<Row>[]>(
    () => [
      {
        id: "member",
        header: t("team.col.member"),
        cell: ({ row: { original: r } }) => (
          <span className="flex min-w-0 items-center gap-2.5">
            <Avatar name={label(r)} />
            <span className="[max-width:60%] min-w-0 shrink-0 truncate font-medium">{label(r)}</span>
            {r.kind === "member" && r.name && r.email && (
              <span className="min-w-0 flex-1 truncate text-muted-foreground">{r.email}</span>
            )}
            {r.kind === "member" && r.is_me && (
              <span className="shrink-0 text-[13px] text-muted-foreground">{t("team.you")}</span>
            )}
          </span>
        ),
        meta: { width: "minmax(240px, 1.4fr)" },
      },
      {
        id: "role",
        header: t("team.col.role"),
        cell: ({ row }) => t(`team.role.${row.original.role}`),
        meta: { width: "128px" },
      },
      {
        id: "joined",
        header: t("team.col.joined"),
        cell: ({ row: { original: r } }) =>
          r.kind === "member" ? (
            <span className="whitespace-nowrap text-muted-foreground tabular-nums">
              {formatDate(r.joined_at, lang)}
            </span>
          ) : (
            <StatusPill tone="sun">{t("team.invited")}</StatusPill>
          ),
        meta: { width: "minmax(168px, 0.8fr)" },
      },
      {
        id: "seen",
        header: t("team.col.lastSeen"),
        cell: ({ row: { original: r } }) => (
          <span className="whitespace-nowrap text-muted-foreground tabular-nums">
            {r.kind === "member"
              ? r.last_sign_in_at
                ? formatAge(r.last_sign_in_at, lang)
                : "–"
              : t("team.until", { date: formatDate(r.expires_at, lang) })}
          </span>
        ),
        meta: { width: "minmax(136px, 0.6fr)", align: "right" },
      },
    ],
    [t, lang],
  );

  const mobileRow = (r: Row): MobileRow => ({
    avatar: <Avatar name={label(r)} size={40} />,
    title: label(r),
    // An invite has no pill here: a long e-mail and the pill do not fit one phone row.
    subtitle:
      r.kind === "member"
        ? [r.name && r.email, t(`team.role.${r.role}`), r.is_me && t("team.you")].filter(Boolean).join(" · ")
        : `${t("team.invited")} · ${t("team.until", { date: formatDate(r.expires_at, lang) })}`,
    meta: r.kind === "member" && r.last_sign_in_at ? formatAge(r.last_sign_in_at, lang) : undefined,
  });

  const invite = owner && (
    <Button size="dash" onClick={() => set({ invite: "1" })}>
      <UserPlusIcon className="size-4" />
      {t("team.invite")}
    </Button>
  );

  return (
    <>
      <PageHeader title={t("nav.team")} count={team.data?.members.length}>
        {!phone && invite}
      </PageHeader>

      {team.isError && (
        <p role="alert" className="m-0 text-destructive">
          {t("common.loadFailed")}
        </p>
      )}

      <Card padding="table">
        <DataTable
          label={t("nav.team")}
          columns={columns}
          data={rows}
          loading={team.isPending}
          skeletonRows={3}
          getRowId={(r) => r.id}
          // Members read the table; only owners have something to do in a row.
          onRowClick={
            owner
              ? (r) => {
                  sheet.opened();
                  set({ open: r.id }, { history: sheet.history });
                }
              : undefined
          }
          mobileRow={mobileRow}
        />
      </Card>

      {phone && invite && <PhoneActionBar>{invite}</PhoneActionBar>}

      <InviteDialog open={!!owner && search.invite === "1"} onClose={() => set({ invite: undefined })} />
      <MemberSheet
        id={owner ? search.open : undefined}
        row={opened}
        loading={team.isPending}
        onClose={() => sheet.close(() => set({ open: undefined }))}
      />
    </>
  );
}

const roleSegments = (t: ReturnType<typeof useT>["t"]) =>
  BRAND_ROLES.map((r) => ({ value: r, label: t(`team.role.${r}`) }));

/** E-mail and role, then send. Keyed by `open`, so every opening starts empty. */
function InviteDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onOpenChange={(next) => !next && onClose()}>
      <DialogContent showCloseButton={false} className="gap-5">
        {open && <InviteForm onClose={onClose} />}
      </DialogContent>
    </Dialog>
  );
}

function InviteForm({ onClose }: { onClose: () => void }) {
  const { t } = useT();
  const te = useTranslations();
  const send = useInviteMember();
  const onError = useToastError();
  const form = useForm({
    resolver: zodResolver(TeamInviteInput),
    defaultValues: { email: "", role: "member" as BrandRole },
  });
  const role = useWatch({ control: form.control, name: "role" });
  const emailError = form.formState.errors.email?.message;
  const submit = form.handleSubmit((v) =>
    send.mutate(v, {
      onSuccess: (invite) => {
        toast.success(t("team.inviteSent", { email: invite.email }));
        onClose();
      },
      onError,
    }),
  );
  return (
    <form noValidate onSubmit={submit} className="flex flex-col gap-5">
      <DialogTitle className="text-base leading-snug font-semibold">{t("team.inviteTitle")}</DialogTitle>
      <div className="flex flex-col gap-2">
        <Label htmlFor="invite-email">{t("team.email")}</Label>
        <Input
          id="invite-email"
          type="email"
          inputMode="email"
          autoComplete="off"
          autoFocus
          aria-invalid={!!emailError}
          className="max-md:h-11"
          {...form.register("email")}
        />
        {emailError && (
          <p className="m-0 text-[13px] text-destructive">
            {te.has(emailError as never) ? te(emailError as never) : emailError}
          </p>
        )}
      </div>
      <div className="flex flex-col gap-2">
        <span className="font-medium">{t("team.col.role")}</span>
        <SegmentedControl
          label={t("team.col.role")}
          value={role}
          onChange={(v) => form.setValue("role", v)}
          segments={roleSegments(t)}
          className="self-start"
        />
        <p className="m-0 text-[13px] text-muted-foreground">{t(`team.can.${role}`)}</p>
      </div>
      <DialogFooter>
        <Button type="button" variant="outline" size="dash" onClick={onClose} disabled={send.isPending}>
          {t("common.cancel")}
        </Button>
        <Button type="submit" size="dash" disabled={send.isPending}>
          {t("team.send")}
        </Button>
      </DialogFooter>
    </form>
  );
}

/** A member (role, remove) or a pending invite (send again, cancel). Owners only. */
function MemberSheet({
  id,
  row,
  loading,
  onClose,
}: {
  id: string | undefined;
  row: Row | undefined;
  loading: boolean;
  onClose: () => void;
}) {
  const { t, lang } = useT();
  const onError = useToastError();
  const setRole = useUpdateMemberRole();
  const remove = useRemoveMember();
  const resend = useResendInvite();
  const cancel = useCancelInvite();
  const [confirm, setConfirm] = useState(false);
  const busy = setRole.isPending || remove.isPending || resend.isPending || cancel.isPending;
  const self = row?.kind === "member" && row.is_me;

  return (
    <>
      <DetailSheet
        open={!!id}
        onClose={onClose}
        loading={loading}
        title={row ? <span className="content-in [overflow-wrap:anywhere]">{label(row)}</span> : "–"}
        meta={
          row &&
          (row.kind === "invite" ? (
            <StatusPill tone="sun" className="content-in">
              {t("team.invited")}
            </StatusPill>
          ) : (
            <span className="content-in text-muted-foreground">
              {[row.name && row.email, t(`team.role.${row.role}`), row.is_me && t("team.you")]
                .filter(Boolean)
                .join(" · ")}
            </span>
          ))
        }
        actions={
          row &&
          (row.kind === "invite" ? (
            <>
              <Button
                variant="outline"
                size="dash"
                disabled={busy}
                onClick={() => cancel.mutate(row.id, { onSuccess: onClose, onError })}
              >
                {t("team.cancelInvite")}
              </Button>
              <Button
                size="dash"
                disabled={busy}
                onClick={() =>
                  resend.mutate(row.id, {
                    onSuccess: () => toast.success(t("team.inviteSent", { email: row.email })),
                    onError,
                  })
                }
              >
                {t("team.resend")}
              </Button>
            </>
          ) : (
            <Button
              variant="outline"
              size="dash"
              className="text-destructive"
              disabled={busy}
              onClick={() => setConfirm(true)}
            >
              {t(self ? "team.leave" : "team.remove")}
            </Button>
          ))
        }
      >
        {row && (
          <SheetBody key={row.id}>
            {row.kind === "member" ? (
              <>
                <div className="flex flex-col gap-2">
                  <span className="font-medium">{t("team.col.role")}</span>
                  <SegmentedControl
                    label={t("team.col.role")}
                    value={row.role}
                    onChange={(role) =>
                      role !== row.role && setRole.mutate({ id: row.id, role }, { onError })
                    }
                    segments={roleSegments(t)}
                    className="self-start"
                  />
                  <p className="m-0 text-[13px] text-muted-foreground">{t(`team.can.${row.role}`)}</p>
                </div>
                <Dates
                  rows={[
                    [t("team.col.joined"), formatDate(row.joined_at, lang)],
                    [
                      t("team.col.lastSeen"),
                      row.last_sign_in_at ? formatAge(row.last_sign_in_at, lang) : "–",
                    ],
                  ]}
                />
              </>
            ) : (
              <Dates
                rows={[
                  [t("team.col.role"), t(`team.role.${row.role}`)],
                  [t("team.sentAt"), formatDate(row.created_at, lang)],
                  [t("team.validUntil"), formatDate(row.expires_at, lang)],
                ]}
              />
            )}
          </SheetBody>
        )}
      </DetailSheet>

      <ConfirmDialog
        open={confirm}
        onOpenChange={setConfirm}
        title={t(self ? "team.leaveConfirm" : "team.removeConfirm", { email: row?.email ?? "" })}
        confirmLabel={t(self ? "team.leave" : "team.remove")}
        destructive
        onConfirm={() =>
          row
            ? remove.mutateAsync({ id: row.id, self: !!self }).then(
                () => !self && onClose(),
                (e: unknown) => {
                  onError(e);
                  throw e;
                },
              )
            : undefined
        }
      />
    </>
  );
}

function Dates({ rows }: { rows: [string, string][] }) {
  return (
    <div className="flex flex-col">
      {rows.map(([label, value]) => (
        <div
          key={label}
          className="flex min-h-10 items-center justify-between gap-4 py-1 [&+&]:shadow-[inset_0_1px_0_var(--border)]"
        >
          <span className="text-muted-foreground">{label}</span>
          <span className="tabular-nums">{value}</span>
        </div>
      ))}
    </div>
  );
}
