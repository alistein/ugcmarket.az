import { z } from "zod";
import { PersonName } from "@/schemas";
import { requireUser } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { acceptMyInvite } from "@/server/services/brand-team";

/** Joins the brand without the invite link. The invite must be for the account's own, proven e-mail. */
export const POST = handler(async (req, { params }) => {
  const id = z.uuid().parse((await params).id);
  const { full_name } = await parseBody(req, z.object({ full_name: PersonName }));
  return ok(await acceptMyInvite(await requireUser(), id, full_name));
});
