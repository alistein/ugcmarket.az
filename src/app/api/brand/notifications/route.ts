import { BrandNotificationPrefsInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { getNotificationPrefs, updateNotificationPrefs } from "@/server/services/brand-notifications";

/** The signed-in brand member's own e-mail notification switches. */
export const GET = handler(async () => ok(await getNotificationPrefs(await requireRole("brand"))));

export const PATCH = handler(async (req) => {
  const input = await parseBody(req, BrandNotificationPrefsInput);
  const user = await requireRole("brand");
  return ok(await updateNotificationPrefs(user, input));
});
