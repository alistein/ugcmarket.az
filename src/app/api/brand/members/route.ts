import { requireRole } from "@/server/auth";
import { handler, ok } from "@/server/http/handler";
import { listTeam } from "@/server/services/brand-team";

/** The brand's members and pending invites. */
export const GET = handler(async () => ok(await listTeam(await requireRole("brand"))));
