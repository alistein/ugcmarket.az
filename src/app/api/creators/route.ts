import { CreatorListQuery, CreatorProfileInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody, parseQuery } from "@/server/http/handler";
import { createMyCreator, listPublicCreators } from "@/server/services/creators";

/** Landing showcase and /creators: approved creators with a photo (public fields, no contacts). */
export const GET = handler(async (req) => ok(await listPublicCreators(parseQuery(req, CreatorListQuery))));

// Creating a profile also looks up the Instagram numbers (Business Discovery, then Apify).
export const maxDuration = 120;

export const POST = handler(async (req) => {
  const user = await requireRole("creator");
  return ok(await createMyCreator(user, await parseBody(req, CreatorProfileInput)), 201);
});
