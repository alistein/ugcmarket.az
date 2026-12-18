import { CreatorViewSource } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok } from "@/server/http/handler";
import { getCreatorContactsForBrand } from "@/server/services/creators";

/** Phone, email and Instagram of an approved creator, for signed-in brands only. */
export const GET = handler<{ handle: string }>(async (req, { params }) => {
  const from = CreatorViewSource.parse(new URL(req.url).searchParams.get("from"));
  const user = await requireRole("brand");
  return ok(await getCreatorContactsForBrand(user, (await params).handle, from));
});
