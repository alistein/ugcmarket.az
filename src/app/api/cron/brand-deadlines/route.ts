import { timingSafeEqual } from "node:crypto";
import { errors } from "@/server/http/errors";
import { handler, ok } from "@/server/http/handler";
import { serverEnv } from "@/server/env";
import { notifyDeadlines } from "@/server/services/brand-notifications";
import { closeEndedListings } from "@/server/services/ended-listings";

/**
 * Daily at 09:00 Baku (Supabase pg_cron, migration 20261228100000): e-mails brand teams whose listing ends in 3 days
 * or tomorrow (wiki decisions/brand-dashboard, D7), then closes the listings that ended and declines everyone
 * still without an answer (services/ended-listings.ts). Called with `Authorization: Bearer $CRON_SECRET`.
 */
export const GET = handler(async (req) => {
  const expected = `Bearer ${serverEnv.cronSecret}`;
  const got = req.headers.get("authorization") ?? "";
  const valid =
    !!serverEnv.cronSecret &&
    got.length === expected.length &&
    timingSafeEqual(Buffer.from(got), Buffer.from(expected));
  if (!valid) throw errors.unauthorized();
  const reminders = await notifyDeadlines();
  return ok({ reminders, ended: await closeEndedListings() });
});
