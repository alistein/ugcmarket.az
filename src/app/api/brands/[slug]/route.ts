import { getUser } from "@/server/auth";
import { errors } from "@/server/http/errors";
import { handler, ok } from "@/server/http/handler";
import { boardViewer, viewBrandPage } from "@/server/services/campaigns";

/** A brand's public page: brand fields and its open listings. */
export const GET = handler<{ slug: string }>(async (_req, { params }) => {
  const { slug } = await params;
  const page = await viewBrandPage(slug, await boardViewer(await getUser()));
  if (!page) throw errors.notFound("brand");
  return ok(page);
});
