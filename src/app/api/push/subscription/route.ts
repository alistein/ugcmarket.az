import { PushSubscriptionInput, PushSubscriptionRemove } from "@/schemas/chat";
import { requireUser } from "@/server/auth";
import { handler, ok, parseBody } from "@/server/http/handler";
import { removePushSubscription, savePushSubscription } from "@/server/services/push-subscriptions";

/** This device's push notifications for the signed-in person (chat, D10): register it, or take it off. */
export const POST = handler(async (req) => {
  const input = await parseBody(req, PushSubscriptionInput);
  return ok(await savePushSubscription(await requireUser(), input));
});

export const DELETE = handler(async (req) => {
  const input = await parseBody(req, PushSubscriptionRemove);
  return ok(await removePushSubscription(await requireUser(), input));
});
