import "server-only";
import { Resend } from "resend";
import { missing } from "@/server/db/missing";
import { createAdminClient } from "@/server/db/supabase";
import { resendKeyMissing, serverEnv } from "@/server/env";
import type { BuiltEmail, EmailLang } from "./shell";

/**
 * Every e-mail the main app sends goes through here (spec "Application results for creators", D11–D14).
 * It is logged in the admin panel's tables, so the admin Emails screen lists it under «Sistem» and the
 * Resend webhook (admin panel) moves its recipient row to delivered, opened, bounced and so on:
 *
 * - `email_messages`: one row per template per Baku day, source 'system' (D12).
 * - `email_recipients`: one row per e-mail, with the address, subject and Resend id. No HTML (D13).
 *
 * Addresses that bounced or complained (`email_suppressions`) are skipped (D14). Logging never blocks a
 * send: a failed log write prints a warning and the e-mail still goes.
 */

export const SYSTEM_TEMPLATES = [
  "brand-new-application",
  "brand-post-submitted",
  "brand-deadline-soon",
  "brand-team-joined",
  "brand-daily-summary",
  "brand-team-invite",
  "creator-application-selected",
  "creator-application-declined",
  "creator-application-expired",
  "creator-brand-interest",
  "creator-weekly-digest",
  "chat-message-brand",
  "chat-message-creator",
] as const;
export type SystemTemplate = (typeof SYSTEM_TEMPLATES)[number];

export type SystemEmail = {
  template: SystemTemplate;
  to: string;
  /** The person it goes to, when they have an account (a team invite may go to a new address). */
  profileId: string | null;
  lang: EmailLang;
  mail: BuiltEmail & { headers?: Record<string, string> };
  /** Display name in From; our address stays. Default: `EMAIL_FROM`. */
  from?: string;
  /** Printed in dev logs: the link a developer opens instead of the e-mail. */
  devLink?: string;
};

/** Baku midnight of today as an ISO time: system messages are grouped per template per Baku day. */
export function bakuDayStart(now = new Date()): string {
  const baku = new Date(now.getTime() + 4 * 3_600_000);
  const midnight = Date.UTC(baku.getUTCFullYear(), baku.getUTCMonth(), baku.getUTCDate()) - 4 * 3_600_000;
  return new Date(midnight).toISOString();
}

/** True when the address bounced or complained before. A missing table counts as "not suppressed". */
async function suppressed(email: string): Promise<boolean> {
  const { data, error } = await createAdminClient()
    .from("email_suppressions")
    .select("reason")
    .eq("email", email)
    .maybeSingle();
  if (error && !missing(error)) console.warn("[email log] suppression check failed", error.code);
  return !!data && data.reason !== "unsubscribed";
}

/** Today's row for this template, made by the first e-mail of the day. */
async function dayMessage(template: SystemTemplate, subject: string, lang: EmailLang): Promise<string> {
  const admin = createAdminClient();
  const find = () =>
    admin
      .from("email_messages")
      .select("id")
      .eq("source", "system")
      .eq("template", template)
      .gte("created_at", bakuDayStart())
      .limit(1)
      .maybeSingle();
  const found = await find();
  if (found.error) throw found.error;
  if (found.data) return found.data.id;
  const now = new Date().toISOString();
  const ins = await admin
    .from("email_messages")
    .insert({ source: "system", template, status: "sent", subject, lang, sent_at: now })
    .select("id")
    .single();
  if (!ins.error) return ins.data.id;
  // Another e-mail made today's row first (unique index): use it.
  if (ins.error.code === "23505") {
    const again = await find();
    if (again.error) throw again.error;
    if (again.data) return again.data.id;
  }
  throw ins.error;
}

type Logged = { messageId: string; recipientId: string } | null;

async function logStart(e: SystemEmail, email: string, status: "queued" | "skipped"): Promise<Logged> {
  try {
    const messageId = await dayMessage(e.template, e.mail.subject, e.lang);
    const { data, error } = await createAdminClient()
      .from("email_recipients")
      .insert({
        message_id: messageId,
        profile_id: e.profileId,
        email,
        subject: e.mail.subject,
        status,
        ...(status === "skipped" && { error: "suppressed" }),
      })
      .select("id")
      .single();
    if (error) throw error;
    return { messageId, recipientId: data.id };
  } catch (err) {
    // Before the migration 'system' fails the source check (23514): send without a log, quietly.
    const pg = err as { code?: string };
    if (!missing(pg) && pg.code !== "23514")
      console.warn("[email log] write failed", err instanceof Error ? err.message : "unknown");
    return null;
  }
}

async function logEnd(log: Logged, result: { id: string } | { error: string }) {
  if (!log) return;
  const admin = createAdminClient();
  const now = new Date().toISOString();
  const sent = "id" in result;
  const { error } = await admin
    .from("email_recipients")
    .update({
      status: sent ? "sent" : "failed",
      resend_id: sent ? result.id : null,
      error: sent ? null : result.error,
      sent_at: sent ? now : null,
      updated_at: now,
    })
    .eq("id", log.recipientId);
  if (error) console.warn("[email log] update failed", error.code);
  await countRecipients(log.messageId);
}

async function countRecipients(messageId: string) {
  const admin = createAdminClient();
  const { count } = await admin
    .from("email_recipients")
    .select("id", { count: "exact", head: true })
    .eq("message_id", messageId);
  if (count != null)
    await admin.from("email_messages").update({ recipient_count: count }).eq("id", messageId);
}

/**
 * Sends one e-mail and logs it. True when Resend took it. Without a Resend key (local dev) nothing is
 * sent or logged; the link is printed instead. Never throws.
 */
export async function sendSystemEmail(e: SystemEmail): Promise<boolean> {
  if (resendKeyMissing(e.template)) {
    if (process.env.NODE_ENV !== "production") console.info(`[email] dev link`, e.devLink ?? "");
    return false;
  }
  const email = e.to.trim().toLowerCase();
  try {
    if (await suppressed(email)) {
      const log = await logStart(e, email, "skipped");
      if (log) await countRecipients(log.messageId);
      return false;
    }
  } catch {
    // A failed check never blocks the e-mail.
  }
  const log = await logStart(e, email, "queued");
  try {
    const { data, error } = await new Resend(serverEnv.resendApiKey).emails.send({
      from: e.from ?? serverEnv.emailFrom,
      to: e.to,
      subject: e.mail.subject,
      html: e.mail.html,
      text: e.mail.text,
      ...(e.mail.headers && { headers: e.mail.headers }),
      tags: [
        { name: "source", value: "system" },
        { name: "template", value: e.template },
        ...(log
          ? [
              { name: "message_id", value: log.messageId },
              { name: "recipient_id", value: log.recipientId },
            ]
          : []),
      ],
    });
    if (error || !data) {
      console.warn(`[email] ${e.template} failed`, error?.name ?? "no id");
      await logEnd(log, { error: error?.name ?? "failed" });
      return false;
    }
    await logEnd(log, { id: data.id });
    return true;
  } catch (err) {
    const name = err instanceof Error ? err.name : "unknown";
    console.warn(`[email] ${e.template} failed`, name);
    await logEnd(log, { error: name });
    return false;
  }
}
