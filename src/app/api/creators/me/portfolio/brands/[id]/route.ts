import { PortfolioBrandUpdate } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { removePortfolioBrand, updatePortfolioBrand } from "@/server/services/portfolio";

export const PATCH = handler<{ id: string }>(async (req, { params }) => {
  const input = await parseBody(req, PortfolioBrandUpdate);
  const user = await requireRole("creator");
  return ok(await updatePortfolioBrand(user, (await params).id, input));
});

export const DELETE = handler<{ id: string }>(async (_req, { params }) => {
  const user = await requireRole("creator");
  return ok(await removePortfolioBrand(user, (await params).id));
});
