import { CreatorViewSource } from "@/schemas";
import { getUser } from "@/server/auth";
import { errors } from "@/server/http/errors";
import { handler, ok } from "@/server/http/handler";
import { getCreatorForViewer } from "@/server/services/creators";

/** Creator profile, no contacts: approved for everyone, pending for brands it applied to. */
export const GET = handler<{ handle: string }>(async (req, { params }) => {
  const from = CreatorViewSource.parse(new URL(req.url).searchParams.get("from"));
  const creator = await getCreatorForViewer(await getUser(), (await params).handle, from);
  if (!creator) throw errors.notFound("creator");
  return ok(creator);
});
