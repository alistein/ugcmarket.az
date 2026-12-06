import { BrandFeedReadInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { getFeed, markFeedRead } from "@/server/services/brand-notifications";

/** The signed-in member's "Bildirişlər": latest notifications and the unread count. */
export const GET = handler(async () => ok(await getFeed(await requireRole("brand"))));

/** Marks the given notifications (`ids`) or all of them as read. */
export const PATCH = handler(async (req) => {
  const input = await parseBody(req, BrandFeedReadInput);
  const user = await requireRole("brand");
  return ok(await markFeedRead(user, input));
});
