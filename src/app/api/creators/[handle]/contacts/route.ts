import { CreatorViewSource } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok } from "@/server/http/handler";
import { getCreatorContactsForBrand } from "@/server/services/creators";

/** An applicant's Instagram and phone, for signed-in brands they applied to. Never e-mail. */
export const GET = handler<{ handle: string }>(async (req, { params }) => {
  const from = CreatorViewSource.parse(new URL(req.url).searchParams.get("from"));
  const user = await requireRole("brand");
  return ok(await getCreatorContactsForBrand(user, (await params).handle, from));
});
