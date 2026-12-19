import { timingSafeEqual } from "node:crypto";
import { errors } from "@/server/http/errors";
import { handler, ok } from "@/server/http/handler";
import { serverEnv } from "@/server/env";
import { sendDailySummaries } from "@/server/services/brand-notifications";

/**
 * Daily at 19:00 Baku (Supabase pg_cron, migration 20261228100000): the daily summary of new applications to each brand member
 * whose summary is on (spec "Brand e-mail preferences", D5–D7). Called with
 * `Authorization: Bearer $CRON_SECRET`.
 */
export const GET = handler(async (req) => {
  const expected = `Bearer ${serverEnv.cronSecret}`;
  const got = req.headers.get("authorization") ?? "";
  const valid =
    !!serverEnv.cronSecret &&
    got.length === expected.length &&
    timingSafeEqual(Buffer.from(got), Buffer.from(expected));
  if (!valid) throw errors.unauthorized();
  return ok(await sendDailySummaries());
});
