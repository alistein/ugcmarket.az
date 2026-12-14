import type { ApplicationProgress, ApplicationProgressEvent, ApplicationResult } from "@/schemas";

/**
 * How far a brand has got with one application, for the creator (spec "Application status for
 * creators"). Pure: `listMyApplications` reads the rows, this turns them into the four stages.
 * "Seen" is the application's own `application_reviews.seen_at`. Profile and contact signals belong to
 * the brand, so they count for every application to that brand sent before them and not yet decided.
 * Never tells who on the team did it, the team's private status or how many times it happened.
 */

export type ProgressSignal = {
  brand_id: string;
  kind: "profile_viewed" | "contacts_opened" | "instagram_clicked";
  created_at: string;
  /** How many times inside that week. Missing before the counter's migration: once. */
  times?: number | null;
};

export type ProgressInput = {
  created_at: string;
  result: ApplicationResult | null;
  result_at: string | null;
  /** Null when the listing is gone. */
  brand_id: string | null;
  /** Only approved brands show anything past "sent", like results and interest e-mails. */
  brand_approved: boolean;
  listing_open: boolean;
  seen_at: string | null;
};

const CONTACT: ReadonlySet<ApplicationProgressEvent> = new Set(["contacts_opened", "instagram_clicked"]);

export function buildProgress(a: ProgressInput, signals: ProgressSignal[]): ApplicationProgress {
  const base = { listing_open: a.listing_open };
  if (a.result) {
    const at = a.result_at ?? a.created_at;
    const before = happened({ ...a, result: null }, signals, Date.parse(at));
    return {
      ...base,
      stage: "result",
      latest: a.result,
      latest_at: at,
      events: [...kinds(before), a.result],
      at: { ...firstAt(before), [a.result]: at },
      times: timesOf(before),
    };
  }
  const events = happened(a, signals, Infinity);
  const latest = events.reduce((x, y) => (Date.parse(y.at) > Date.parse(x.at) ? y : x));
  const stage = events.some((e) => CONTACT.has(e.kind)) ? "contact" : events.length > 1 ? "seen" : "sent";
  return {
    ...base,
    stage,
    latest: latest.kind,
    latest_at: latest.at,
    events: kinds(events),
    at: firstAt(events),
    times: timesOf(events),
  };
}

type Happened = { kind: ApplicationProgressEvent; at: string; times?: number };

/** The first time each kind happened. */
function firstAt(events: Happened[]) {
  const at: ApplicationProgress["at"] = {};
  for (const e of events) {
    const known = at[e.kind];
    if (!known || Date.parse(e.at) < Date.parse(known)) at[e.kind] = e.at;
  }
  return at;
}

/** How often each counted kind happened, left out when it was once. */
function timesOf(events: Happened[]) {
  const sum: ApplicationProgress["times"] = {};
  for (const e of events) if (e.times) sum[e.kind] = (sum[e.kind] ?? 0) + e.times;
  for (const k of Object.keys(sum) as (keyof typeof sum)[]) if ((sum[k] ?? 0) < 2) delete sum[k];
  return sum;
}

const kinds = (events: Happened[]) => [...new Set(events.map((e) => e.kind))];

/** What the brand did with this application up to `until`, starting with "sent". */
function happened(a: ProgressInput, signals: ProgressSignal[], until: number): Happened[] {
  const events: Happened[] = [{ kind: "sent", at: a.created_at }];
  if (a.brand_approved) {
    const sent = Date.parse(a.created_at);
    if (a.seen_at && Date.parse(a.seen_at) <= until) events.push({ kind: "seen", at: a.seen_at });
    for (const s of signals) {
      const at = Date.parse(s.created_at);
      if (s.brand_id === a.brand_id && at >= sent && at <= until) {
        events.push({ kind: s.kind, at: s.created_at, times: s.times ?? 1 });
      }
    }
  }
  return events;
}
