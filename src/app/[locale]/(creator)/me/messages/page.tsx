"use client";

import { Suspense } from "react";
import { CreatorMessages } from "@/features/chat/components/creator-messages";

export default function Page() {
  // Reads the URL (the open chat): Cache Components needs the boundary.
  return (
    <Suspense>
      <CreatorMessages />
    </Suspense>
  );
}
