import { getUser } from "@/server/auth";
import { errors } from "@/server/http/errors";
import { handler, ok } from "@/server/http/handler";
import { getFolderForViewer } from "@/server/services/portfolio";

/** The page at /@handle/folder. An old link answers with the folder's current slug. */
export const GET = handler<{ handle: string; folder: string }>(async (_req, { params }) => {
  const { handle, folder } = await params;
  const page = await getFolderForViewer(await getUser(), handle, folder);
  if (!page) throw errors.notFound("folder");
  return ok(page);
});
