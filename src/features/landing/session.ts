"use client";

import * as React from "react";

const noSubscribe = () => () => {};
const hasSessionCookie = () => /(?:^|;\s*)sb-[^=;]*-auth-token/.test(document.cookie);

/**
 * True when a Supabase session cookie exists. Read after hydration; the static page says false.
 * Lets the landing skip `/api/me` for signed-out visitors.
 */
export function useHasSessionCookie() {
  return React.useSyncExternalStore(noSubscribe, hasSessionCookie, () => false);
}
