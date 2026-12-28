"use client";

import { useCallback, useSyncExternalStore } from "react";
import type { MyApplication } from "./hooks";

/**
 * New acceptances: the red dot on "Qəbul olduğum" (Müraciətlərim) and the red count on the tab bar. New is
 * later than the last one the creator has seen under that filter. The mark is kept on this device, per creator.
 */
const seenKey = (creatorId: string) => `ugc:accepted-seen:${creatorId}`;
const CHANGED = "ugc:accepted-seen";
/** What this page load has seen, for when the browser blocks storage. */
const memory = new Map<string, string>();

function read(key: string): string | null {
  try {
    return localStorage.getItem(key) ?? memory.get(key) ?? null;
  } catch {
    return memory.get(key) ?? null;
  }
}

type Decided = Pick<MyApplication, "result" | "result_at">;

/** When the brand accepted most recently; null: nobody has. */
export function newestAccepted(list: readonly Decided[]): string | null {
  let newest: string | null = null;
  for (const a of list) {
    if (a.result !== "accepted" || !a.result_at) continue;
    if (!newest || Date.parse(a.result_at) > Date.parse(newest)) newest = a.result_at;
  }
  return newest;
}

export const isNewer = (newest: string | null, seen: string | null) =>
  !!newest && (!seen || Date.parse(newest) > Date.parse(seen));

/** How many acceptances the creator has not seen yet. */
export const countNew = (list: readonly Decided[], seen: string | null) =>
  list.filter((a) => a.result === "accepted" && isNewer(a.result_at, seen)).length;

function subscribe(onChange: () => void) {
  window.addEventListener(CHANGED, onChange);
  // Another tab of the same browser.
  window.addEventListener("storage", onChange);
  return () => {
    window.removeEventListener(CHANGED, onChange);
    window.removeEventListener("storage", onChange);
  };
}

export function useAcceptedSeen(creatorId: string | undefined, list: readonly Decided[] | undefined) {
  const newest = newestAccepted(list ?? []);
  const key = creatorId ? seenKey(creatorId) : null;
  const seen = useSyncExternalStore(
    subscribe,
    () => (key ? read(key) : null),
    () => null,
  );
  const newCount = key ? countNew(list ?? [], seen) : 0;
  const markSeen = useCallback(() => {
    if (!key || !newest || !isNewer(newest, read(key))) return;
    memory.set(key, newest);
    try {
      localStorage.setItem(key, newest);
    } catch {
      // Storage blocked: seen until the page is loaded again.
    }
    window.dispatchEvent(new Event(CHANGED));
  }, [key, newest]);
  return { newCount, markSeen };
}
