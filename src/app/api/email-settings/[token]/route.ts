import { z } from "zod";
import { BrandNotificationPrefsInput } from "@/schemas";
import { errors } from "@/server/http/errors";
import { handler, ok, parseBody } from "@/server/http/handler";
import { getEmailSettings, updateEmailSettings } from "@/server/services/email-settings";

/**
 * The e-mail settings page's data, by the token in the link (no sign-in; spec D10). The token is the
 * only key: an unknown or malformed one is "not found".
 */
const Token = z.uuid();
const token = async (params: Promise<{ token: string }>) => {
  const t = Token.safeParse((await params).token);
  if (!t.success) throw errors.notFound("emailSettings");
  return t.data;
};

export const GET = handler<{ token: string }>(async (_req, { params }) =>
  ok(await getEmailSettings(await token(params))),
);

export const PATCH = handler<{ token: string }>(async (req, { params }) => {
  const t = await token(params);
  const input = await parseBody(req, BrandNotificationPrefsInput);
  return ok(await updateEmailSettings(t, input));
});
