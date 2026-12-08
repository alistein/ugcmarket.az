import { CreatorNotificationPrefsInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import {
  getCreatorNotificationPrefs,
  updateCreatorNotificationPrefs,
} from "@/server/services/application-results";

/** The signed-in creator's own e-mail switches (application results, spec D10). */
export const GET = handler(async () => ok(await getCreatorNotificationPrefs(await requireRole("creator"))));

export const PATCH = handler(async (req) => {
  const input = await parseBody(req, CreatorNotificationPrefsInput);
  const user = await requireRole("creator");
  return ok(await updateCreatorNotificationPrefs(user, input));
});
