import "server-only";
import type { HiddenReason } from "@/schemas";
import { createUserClient } from "@/server/db/supabase";
import { bakuToday } from "./campaigns";

/**
 * What a brand still sees once its listing is over (founders, 2026-12-30): the creators it accepted. Everyone
 * else stays in the list as a blurred row with the reason, so the server sends nothing about them: no name,
 * numbers, message, contacts, chat, and no way to answer them any more.
 */

type Listing = { status: string; deadline: string | null };
type Decision = {
  /** The team's status (`application_reviews`). */
  brand_status: string;
  /** What the creator was told; undefined or null: nothing yet. */
  result?: string | null;
  result_reason?: string | null;
};

/** Closed, or past its deadline (the daily job closes it the next morning). */
export const isOver = (c: Listing, today = bakuToday()) =>
  c.status === "closed" ||
  ((c.status === "published" || c.status === "paused") && !!c.deadline && c.deadline < today);

/** Why the brand does not see this application any more; null: it does. */
export function hiddenReason(a: Decision, c: Listing, today = bakuToday()): HiddenReason | null {
  if (!isOver(c, today)) return null;
  // Accepted by the team counts even when telling the creator failed: the brand has to finish it.
  if (a.result === "accepted" || (!a.result && a.brand_status === "accepted")) return null;
  if (a.result_reason === "expired") return "expired";
  if (a.result_reason === "filled") return "closed";
  if (a.result === "declined" || a.brand_status === "declined") return "declined";
  return c.status === "closed" ? "closed" : "expired";
}

type Row = {
  result: string | null;
  campaign: Listing;
  review: { status: string } | { status: string }[] | null;
};

/** The same for an application as it is read from the database. */
export function isHidden({ result, campaign, review }: Row, today = bakuToday()) {
  const brand_status = (Array.isArray(review) ? review[0] : review)?.status ?? "new";
  return hiddenReason({ brand_status, result }, campaign, today) !== null;
}

/** Which of these applications the brand no longer sees. Read with the person's own client (RLS). */
export async function hiddenAmong(ids: string[]): Promise<Set<string>> {
  const hidden = new Set<string>();
  if (ids.length === 0) return hidden;
  const supabase = await createUserClient();
  const today = bakuToday();
  // Ids go in the URL: a few at a time.
  const parts = Array.from({ length: Math.ceil(ids.length / 150) }, (_, i) =>
    ids.slice(i * 150, (i + 1) * 150),
  );
  const answers = await Promise.all(
    parts.map((part) =>
      supabase
        .from("applications")
        .select("id, result, campaign:campaigns!inner(status, deadline), review:application_reviews(status)")
        .in("id", part),
    ),
  );
  for (const { data, error } of answers) {
    if (error) throw error;
    for (const a of data) if (isHidden(a, today)) hidden.add(a.id);
  }
  return hidden;
}
