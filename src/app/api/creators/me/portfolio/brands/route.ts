import { PortfolioBrandInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { addPortfolioBrand } from "@/server/services/portfolio";

/** A brand the creator worked with, by its Instagram (looked up once: paid, rate limited). */
export const POST = handler(async (req) => {
  const input = await parseBody(req, PortfolioBrandInput);
  return ok(await addPortfolioBrand(await requireRole("creator"), input), 201);
});

// Third-party providers can take up to ~2 minutes.
export const maxDuration = 120;
