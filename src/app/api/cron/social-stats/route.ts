import { timingSafeEqual } from "node:crypto";
import { errors } from "@/server/http/errors";
import { handler, ok } from "@/server/http/handler";
import { serverEnv } from "@/server/env";
import { alertApifyCredit } from "@/server/social/apify-credit";
import { refreshStaleStats } from "@/server/services/social-stats";

/**
 * Daily (Supabase pg_cron, migration 20261228100000). Re-checks social numbers and portfolio posts older than a month,
 * oldest first, within a time budget; the next run continues. Also warns the founders when the Apify credit is low. Called with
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
  await alertApifyCredit();
  return ok(await refreshStaleStats({ budgetMs: 240_000 }));
});

export const maxDuration = 300;
