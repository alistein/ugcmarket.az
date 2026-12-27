import { PortfolioItemUpdate } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, noContent, ok, parseBody } from "@/server/http/handler";
import { removePortfolioItem } from "@/server/services/creators";
import { updatePortfolioItem } from "@/server/services/portfolio";

/** One video's name, folders and brands. */
export const PATCH = handler<{ id: string }>(async (req, { params }) => {
  const input = await parseBody(req, PortfolioItemUpdate);
  const user = await requireRole("creator");
  return ok(await updatePortfolioItem(user, (await params).id, input));
});

export const DELETE = handler<{ id: string }>(async (_req, { params }) => {
  const user = await requireRole("creator");
  await removePortfolioItem(user, (await params).id);
  return noContent();
});
