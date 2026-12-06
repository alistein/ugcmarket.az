import { z } from "zod";
import { handler, ok } from "@/server/http/handler";
import { getInvite } from "@/server/services/brand-team";

const Token = z
  .string()
  .min(20)
  .max(100)
  .regex(/^[A-Za-z0-9_-]+$/);

/** Public: what the invite page shows (brand, masked e-mail, whether the link still works). */
export const GET = handler(async (_req, { params }) => {
  const token = Token.parse((await params).token);
  return ok(await getInvite(token));
});
