import "server-only";
import { createAdminClient } from "@/server/db/supabase";
import { serverEnv } from "@/server/env";

/**
 * Tells the founders when the Apify credit is running out (founders, 2026-12-27: it ran out on 21 and 26
 * December, and creators could not connect Instagram until somebody noticed). Writes `push_events` rows;
 * the admin panel sends them (`server/push/registry.ts`: `apify.low`, `apify.out`).
 */

/** Warn below this. A usual day costs about $1, so this is two to three days ahead. */
export const LOW_USD = 3;
/** One push of each type per day at most. Under 24 h, so the daily cron's own jitter can't skip a day. */
const REPEAT_MS = 20 * 60 * 60 * 1000;
/** While the credit is out every lookup fails: don't ask the database about each of them. */
const RECHECK_MS = 10 * 60 * 1000;

export type ApifyCredit = { remaining_usd: number; resets_at: string | null };
type Limits = {
  data?: {
    monthlyUsageCycle?: { endAt?: string };
    limits?: { maxMonthlyUsageUsd?: number };
    current?: { monthlyUsageUsd?: number };
  };
};

/**
 * Apify refused to run because of money: 402 without credit, 403 `platform-feature-disabled` at the monthly
 * limit. Match the type, not the sentence: the wording changed on 2027-01-01 and the alert came 12 hours late.
 */
export const isApifyCreditError = (message: string) =>
  /HTTP 402|not-enough-usage|platform-feature-disabled|usage hard limit exceeded/i.test(message);

export function readCredit(json: Limits): ApifyCredit | null {
  const max = json.data?.limits?.maxMonthlyUsageUsd;
  const used = json.data?.current?.monthlyUsageUsd;
  if (typeof max !== "number" || typeof used !== "number") return null;
  return {
    remaining_usd: Math.max(0, Math.round((max - used) * 100) / 100),
    resets_at: json.data?.monthlyUsageCycle?.endAt ?? null,
  };
}

export function creditAlert(credit: ApifyCredit | null, refused: boolean) {
  if (refused || credit?.remaining_usd === 0) return "apify.out" as const;
  return credit && credit.remaining_usd < LOW_USD ? ("apify.low" as const) : null;
}

async function fetchCredit() {
  const res = await fetch("https://api.apify.com/v2/users/me/limits", {
    headers: { Authorization: `Bearer ${serverEnv.apifyToken}` },
    signal: AbortSignal.timeout(10_000),
    cache: "no-store",
  });
  if (!res.ok) throw new Error(`limits: HTTP ${res.status}`);
  return readCredit((await res.json()) as Limits);
}

let refusedAt = 0;

/**
 * Check the credit and queue a push when it is low or gone. `refused`: Apify has just turned a lookup down.
 * Never throws: an alert must not break the lookup or the cron it runs in.
 */
export async function alertApifyCredit({ refused = false } = {}) {
  if (!serverEnv.apifyToken) return;
  if (refused) {
    if (Date.now() - refusedAt < RECHECK_MS) return;
    refusedAt = Date.now();
  }
  try {
    const credit = await fetchCredit().catch((e) => {
      console.error("[apify-credit]", (e as Error).message);
      return null;
    });
    const type = creditAlert(credit, refused);
    if (!type) return;
    const db = createAdminClient();
    const { data: sent, error } = await db
      .from("push_events")
      .select("id")
      .eq("type", type)
      .gte("created_at", new Date(Date.now() - REPEAT_MS).toISOString())
      .limit(1);
    if (error) throw new Error(error.message);
    if (sent.length) return;
    const { error: insertError } = await db.from("push_events").insert({ type, payload: { ...credit } });
    if (insertError) throw new Error(insertError.message);
  } catch (e) {
    console.error("[apify-credit]", (e as Error).message);
  }
}
