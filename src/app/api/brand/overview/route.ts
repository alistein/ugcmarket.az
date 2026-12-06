import { BrandOverviewQuery } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseQuery } from "@/server/http/handler";
import { getBrandOverview } from "@/server/services/brand-inbox";

/** The brand dashboard's home: numbers for a period (?period=7d|30d|90d|all), what needs attention, live listings. */
export const GET = handler(async (req) => {
  const { period } = parseQuery(req, BrandOverviewQuery);
  return ok(await getBrandOverview(await requireRole("brand"), period));
});
