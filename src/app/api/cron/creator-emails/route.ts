import { timingSafeEqual } from "node:crypto";
import { errors } from "@/server/http/errors";
import { handler, ok } from "@/server/http/handler";
import { serverEnv } from "@/server/env";
import { runCreatorEmails } from "@/server/services/creator-interest";

/**
 * Every 15 minutes (Supabase pg_cron + pg_net, migration 20261220100001; spec "Creator interest
 * notifications", D10): batched interest e-mails and, from Monday 11:00 Baku, the weekly digest.
 * Called with `Authorization: Bearer $CRON_SECRET`.
 */
export const maxDuration = 300;
export const GET = handler(async (req) => {
  const expected = `Bearer ${serverEnv.cronSecret}`;
  const got = req.headers.get("authorization") ?? "";
  const valid =
    !!serverEnv.cronSecret &&
    got.length === expected.length &&
    timingSafeEqual(Buffer.from(got), Buffer.from(expected));
  if (!valid) throw errors.unauthorized();
  return ok(await runCreatorEmails());
});
