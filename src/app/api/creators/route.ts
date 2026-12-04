import { CreatorProfileInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { createMyCreator, listShowcaseCreators } from "@/server/services/creators";

/**
 * Landing showcase: the six approved creators with the biggest audience (public fields, no
 * contacts). Fixed size, no paging or total, so it cannot be used to list every creator.
 */
export const GET = handler(async () => ok(await listShowcaseCreators()));

// Creating a profile also looks up the Instagram numbers (Business Discovery, then Apify).
export const maxDuration = 120;

export const POST = handler(async (req) => {
  const user = await requireRole("creator");
  return ok(await createMyCreator(user, await parseBody(req, CreatorProfileInput)), 201);
});
