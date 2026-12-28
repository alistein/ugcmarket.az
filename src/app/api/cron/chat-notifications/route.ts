import { timingSafeEqual } from "node:crypto";
import { serverEnv } from "@/server/env";
import { errors } from "@/server/http/errors";
import { handler, ok } from "@/server/http/handler";
import { runChatNotifications } from "@/server/services/chat-notifications";

/**
 * Every 5 minutes (Supabase pg_cron + pg_net, migration 20261229100200): e-mails about chat messages
 * unread for 10 minutes. Called with `Authorization: Bearer $CRON_SECRET`.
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
  return ok(await runChatNotifications());
});
