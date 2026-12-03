import { timingSafeEqual } from "node:crypto";
import { z } from "zod";
import { errors } from "@/server/http/errors";
import { handler, ok, parseBody } from "@/server/http/handler";
import { serverEnv } from "@/server/env";
import { backfillInstagramProfiles } from "@/server/services/instagram-prefill";

/**
 * TEMPORARY (Instagram profile prefill spec, 2026-12-03). Fills the EMPTY avatar/bio of creators
 * who signed up before the prefill existed, from their Instagram. Run by hand, then delete this
 * route and backfillInstagramProfiles():
 *
 *   curl -X POST $URL/api/internal/backfill-instagram-profile \
 *     -H "Authorization: Bearer $CRON_SECRET" -H "Content-Type: application/json" \
 *     -d '{"dry_run": true}'
 *
 * Repeat with the returned next_cursor until it is null. Safe to re-run: filled fields are skipped.
 */
const Body = z.object({
  dry_run: z.boolean().default(true),
  limit: z.number().int().min(1).max(100).default(20),
  cursor: z.uuid().nullable().default(null),
  creator_ids: z.array(z.uuid()).max(100).nullable().default(null),
});

export const POST = handler(async (req) => {
  const expected = `Bearer ${serverEnv.cronSecret}`;
  const got = req.headers.get("authorization") ?? "";
  const valid =
    !!serverEnv.cronSecret &&
    got.length === expected.length &&
    timingSafeEqual(Buffer.from(got), Buffer.from(expected));
  if (!valid) throw errors.unauthorized();

  const body = await parseBody(req, Body);
  return ok(
    await backfillInstagramProfiles({
      dryRun: body.dry_run,
      limit: body.limit,
      cursor: body.cursor,
      creatorIds: body.creator_ids,
      budgetMs: 240_000,
    }),
  );
});

export const maxDuration = 300;
