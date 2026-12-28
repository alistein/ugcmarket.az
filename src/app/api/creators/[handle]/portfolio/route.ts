import { CreatorViewSource } from "@/schemas";
import { getUser } from "@/server/auth";
import { errors } from "@/server/http/errors";
import { handler, ok } from "@/server/http/handler";
import { getPortfolioForViewer } from "@/server/services/portfolio";

/** The page at /@handle: approved creators for everyone, pending ones for brands they applied to. */
export const GET = handler<{ handle: string }>(async (req, { params }) => {
  const from = CreatorViewSource.parse(new URL(req.url).searchParams.get("from"));
  const portfolio = await getPortfolioForViewer(await getUser(), (await params).handle, from);
  if (!portfolio) throw errors.notFound("creator");
  return ok(portfolio);
});
