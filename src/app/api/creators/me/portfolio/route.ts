import { PortfolioItemInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { addPortfolioItem } from "@/server/services/creators";
import { getMyPortfolio } from "@/server/services/portfolio";

/** The owner's portfolio: also empty folders, brands without a video, and before approval. */
export const GET = handler(async () => ok(await getMyPortfolio(await requireRole("creator"))));

export const POST = handler(async (req) => {
  const user = await requireRole("creator");
  return ok(await addPortfolioItem(user, await parseBody(req, PortfolioItemInput)), 201);
});
