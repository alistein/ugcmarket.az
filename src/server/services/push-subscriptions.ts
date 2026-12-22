import "server-only";
import type { PushSubscriptionInput, PushSubscriptionRemove } from "@/schemas/chat";
import type { SessionUser } from "@/server/auth";
import { missing } from "@/server/db/missing";
import { createAdminClient } from "@/server/db/supabase";
import { errors } from "@/server/http/errors";
import { isPushEndpoint } from "@/server/push";

/**
 * The signed-in person's devices for Web Push (spec "UGCMarket Chat: v1", D10). Service role: the table is
 * closed to everyone, and a device that changes hands has to move from its last owner to the new one.
 */

/** More than anybody has: the oldest ones go, so one account cannot make the server post without end. */
export const MAX_DEVICES = 10;

const bytes = (base64: string) => Buffer.from(base64, "base64url").length;

/** The keys as every browser makes them: a P-256 point and 16 random bytes. */
export const validKeys = (k: PushSubscriptionInput["keys"]) => bytes(k.p256dh) === 65 && bytes(k.auth) === 16;

/** False before the chat migration: there is nowhere to keep it, and the browser tries again later. */
export async function savePushSubscription(
  user: SessionUser,
  input: PushSubscriptionInput,
): Promise<{ saved: boolean }> {
  if (!isPushEndpoint(input.endpoint) || !validKeys(input.keys))
    throw errors.validation({ endpoint: "not a push service" });
  const admin = createAdminClient();
  // The endpoint is the device: whoever is signed in on it now owns it.
  const { error } = await admin.from("web_push_subscriptions").upsert(
    {
      endpoint: input.endpoint,
      profile_id: user.id,
      p256dh: input.keys.p256dh,
      auth: input.keys.auth,
      locale: input.locale,
      last_seen_at: new Date().toISOString(),
    },
    { onConflict: "endpoint" },
  );
  if (missing(error)) return { saved: false };
  if (error) throw error;

  const { data: extra } = await admin
    .from("web_push_subscriptions")
    .select("id")
    .eq("profile_id", user.id)
    .order("last_seen_at", { ascending: false })
    .range(MAX_DEVICES, MAX_DEVICES + 100);
  if (extra?.length)
    await admin
      .from("web_push_subscriptions")
      .delete()
      .in(
        "id",
        extra.map((d) => d.id),
      );
  return { saved: true };
}

/** Only the person's own device: somebody else's endpoint changes nothing. */
export async function removePushSubscription(
  user: SessionUser,
  input: PushSubscriptionRemove,
): Promise<{ removed: boolean }> {
  const { data, error } = await createAdminClient()
    .from("web_push_subscriptions")
    .delete()
    .eq("endpoint", input.endpoint)
    .eq("profile_id", user.id)
    .select("id");
  if (missing(error)) return { removed: false };
  if (error) throw error;
  return { removed: data.length > 0 };
}
