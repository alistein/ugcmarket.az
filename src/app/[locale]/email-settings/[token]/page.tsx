import type { Metadata } from "next";
import { Suspense } from "react";
import { EmailSettingsView } from "@/features/email-settings/components/email-settings-view";

// A private link (spec "Brand e-mail preferences", D10): never indexed, never sent on as a referrer.
export const metadata: Metadata = { robots: { index: false, follow: false }, referrer: "no-referrer" };

async function EmailSettings({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  // Keyed by the token: a new link ("Yeni link") is a fresh screen.
  return <EmailSettingsView key={token} token={token} />;
}

export default function Page({ params }: PageProps<"/[locale]/email-settings/[token]">) {
  // The token is read from the route at request time: Cache Components needs the boundary.
  return (
    <Suspense>
      <EmailSettings params={params} />
    </Suspense>
  );
}
