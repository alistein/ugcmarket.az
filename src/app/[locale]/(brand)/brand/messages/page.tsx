"use client";

import { Suspense } from "react";
import { BrandMessages } from "@/features/chat/components/brand-messages";

export default function Page() {
  // Reads the URL (the open chat and applicant): Cache Components needs the boundary.
  return (
    <Suspense>
      <BrandMessages />
    </Suspense>
  );
}
