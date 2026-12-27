import { FolderUpdate } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { deleteFolder, updateFolder } from "@/server/services/portfolio";

export const PATCH = handler<{ id: string }>(async (req, { params }) => {
  const input = await parseBody(req, FolderUpdate);
  const user = await requireRole("creator");
  return ok(await updateFolder(user, (await params).id, input));
});

export const DELETE = handler<{ id: string }>(async (_req, { params }) => {
  const user = await requireRole("creator");
  return ok(await deleteFolder(user, (await params).id));
});
