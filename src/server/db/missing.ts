import "server-only";

/**
 * The table, column or function is not in the database yet (a migration of this branch is not applied).
 * Services fall back to the old behaviour instead of failing.
 */
export const missing = (e: { code?: string } | null) =>
  !!e && ["42P01", "42883", "PGRST200", "PGRST202", "PGRST205"].includes(e.code ?? "");
