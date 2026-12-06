import { z } from "zod";
import { ApplicationReviewInput } from "@/schemas";
import { requireRole } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { updateApplicationReview } from "@/server/services/brand-inbox";

/** The brand's private status and note on an application. */
export const PATCH = handler<{ id: string }>(async (req, { params }) => {
  const id = z.uuid().parse((await params).id);
  const input = await parseBody(req, ApplicationReviewInput);
  return ok(await updateApplicationReview(await requireRole("brand"), id, input));
});
