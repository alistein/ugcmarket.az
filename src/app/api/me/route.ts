import { MePatch } from "@/schemas";
import { getUser, requireUser } from "@/server/auth";
import { handler, noContent, ok, parseBody } from "@/server/http/handler";
import { deleteAccount, getMe } from "@/server/services/me";
import { updateMe } from "@/server/services/people";

/** GET current user (null when signed out). */
export const GET = handler(async () => {
  const user = await getUser();
  return ok(user ? await getMe(user) : null);
});

/** Language and/or the person's own name. */
export const PATCH = handler(async (req) => {
  const user = await requireUser();
  const patch = await parseBody(req, MePatch);
  await updateMe(user, patch);
  return noContent();
});

/** Deletes the signed-in account and its data. Used by the mobile app's Settings (Apple 5.1.1(v)). */
export const DELETE = handler(async () => {
  const user = await requireUser();
  await deleteAccount(user);
  return noContent();
});
