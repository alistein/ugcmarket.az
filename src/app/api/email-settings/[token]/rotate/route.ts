import { z } from "zod";
import { handler, ok } from "@/server/http/handler";
import { rotateEmailToken } from "@/server/services/email-settings";

/** "Yeni link": a new token; the old link stops working (spec D11). */
export const POST = handler<{ token: string }>(async (_req, { params }) =>
  ok(await rotateEmailToken(z.uuid().parse((await params).token))),
);
