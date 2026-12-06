import { z } from "zod";
import { PersonName } from "@/schemas";
import { requireUser } from "@/server/auth";
import { handler, ok } from "@/server/http/handler";
import { acceptInvite } from "@/server/services/brand-team";

const Token = z
  .string()
  .min(20)
  .max(100)
  .regex(/^[A-Za-z0-9_-]+$/);

/** Joins the brand. Any signed-in account may try: the role is set by the invite when it has none. */
/** Optional body `{ full_name }`: the person's own name, saved on their profile. */
export const POST = handler(async (req, { params }) => {
  const token = Token.parse((await params).token);
  const body = await req.json().catch(() => ({}));
  const { full_name } = z.object({ full_name: PersonName.optional() }).parse(body ?? {});
  return ok(await acceptInvite(await requireUser(), token, full_name));
});
