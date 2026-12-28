import "server-only";
import { trackException } from "@/server/analytics";
import { errors } from "./errors";

/**
 * The database refused something our own checks had allowed: RLS or a missing grant (42501), an update that
 * matched no row, a row that should be there and is not. The person gets the usual 403, but it is probably our
 * bug, so it is logged and reported. For a refusal we expect, throw `errors.forbidden()`.
 * `operation`: a fixed name ("posts.insert"), never ids or anything a person typed.
 */
export function denied(operation: string, cause?: { code?: string } | null) {
  const code = cause?.code ?? "no_row";
  console.error(`[denied] ${operation}`, code);
  trackException(new Error(`Denied: ${operation} (${code})`), null, null, { operation, db_code: code });
  return errors.forbidden();
}
