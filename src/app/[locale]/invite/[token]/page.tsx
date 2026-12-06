import type { Metadata } from "next";
import { Suspense } from "react";
import { InviteView } from "@/features/team/components/invite-view";

// A private link: never indexed.
export const metadata: Metadata = { robots: { index: false, follow: false } };

async function Invite({ params }: { params: Promise<{ token: string }> }) {
  const { token } = await params;
  return <InviteView token={token} />;
}

export default function Page({ params }: PageProps<"/[locale]/invite/[token]">) {
  // The token is read from the route at request time: Cache Components needs the boundary.
  return (
    <Suspense>
      <Invite params={params} />
    </Suspense>
  );
}
