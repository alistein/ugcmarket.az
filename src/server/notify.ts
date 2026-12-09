import "server-only";
import { Resend } from "resend";
import { resendKeyMissing, serverEnv } from "@/server/env";

/**
 * Internal e-mail to the founders when someone finishes registration (a creator or brand profile is created).
 * Recipients come from `ADMIN_NOTIFY_EMAILS` (comma-separated); empty list or no Resend key → nothing is sent.
 * Carries only the public name and a link to the admin review queue: never phone, e-mail or other contacts.
 * Never throws: a failed notification must not break the sign-up.
 */
export async function notifyNewRegistration(who: { kind: "creator" | "brand"; id: string; name: string }) {
  const to = serverEnv.adminNotifyEmails;
  if (to.length === 0 || resendKeyMissing("new registration e-mail")) return;
  const isCreator = who.kind === "creator";
  const tab = isCreator ? "creators" : "brands";
  const link = `${serverEnv.adminUrl}/review?tab=${tab}&open=${who.id}`;
  const subject = isCreator
    ? `Yeni kreator qeydiyyatdan keçdi: ${who.name}`
    : `Yeni brend qeydiyyatdan keçdi: ${who.name}`;
  const text = [
    isCreator ? `Kreator: ${who.name}` : `Brend: ${who.name}`,
    "Profil yoxlama gözləyir",
    "",
    `Yoxlamaq üçün: ${link}`,
  ].join("\n");
  try {
    const { error } = await new Resend(serverEnv.resendApiKey).emails.send({
      from: serverEnv.emailFrom,
      to,
      subject,
      text,
    });
    if (error) console.warn("[notify] new registration e-mail failed", error.name);
  } catch (e) {
    console.warn("[notify] new registration e-mail failed", e instanceof Error ? e.name : "unknown");
  }
}
