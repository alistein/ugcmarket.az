import { FolderInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { createFolder } from "@/server/services/portfolio";

/** "Yeni portfolio": a folder with its own link. */
export const POST = handler(async (req) => {
  const input = await parseBody(req, FolderInput);
  return ok(await createFolder(await requireRole("creator"), input), 201);
});
