import { PostLinkInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { submitPost } from "@/server/services/posts";

/** The creator sends or replaces the video link of an accepted application (spec "Collaboration video"). */
export const POST = handler(async (req) => {
  const user = await requireRole("creator");
  return ok(await submitPost(user, await parseBody(req, PostLinkInput)), 201);
});
