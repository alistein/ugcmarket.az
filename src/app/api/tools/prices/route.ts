import { handler, ok } from "@/server/http/handler";
import { priceBenchmarks } from "@/server/services/tools";

/** Price calculator data: what creators ask per format and follower group (aggregates only). */
export const GET = handler(async () => ok(await priceBenchmarks()));
