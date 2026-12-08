import { z } from "zod";
import { EMAIL_SETTINGS_KINDS } from "@/schemas";
import { handler, ok } from "@/server/http/handler";
import { unsubscribeByToken } from "@/server/services/email-settings";

/**
 * RFC 8058 one-click unsubscribe (`List-Unsubscribe-Post`): the mail app POSTs here and this kind of
 * e-mail is turned off (spec D13). POST only: link scanners GET, and must never unsubscribe anyone.
 */
export const POST = handler<{ token: string }>(async (req, { params }) => {
  const token = z.uuid().parse((await params).token);
  const kind = z.enum(EMAIL_SETTINGS_KINDS).parse(new URL(req.url).searchParams.get("kind"));
  await unsubscribeByToken(token, kind);
  return ok({ unsubscribed: kind });
});
