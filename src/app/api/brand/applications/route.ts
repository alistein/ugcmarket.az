import { requireRole } from "@/server/auth";
import { handler, ok } from "@/server/http/handler";
import { listBrandApplications } from "@/server/services/brand-inbox";

/** The inbox: every application to the brand's listings, with the team's status. */
export const GET = handler(async () => ok(await listBrandApplications(await requireRole("brand"))));
