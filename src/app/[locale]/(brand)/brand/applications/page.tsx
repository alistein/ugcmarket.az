"use client";

import { Suspense } from "react";
import { ApplicationsPage } from "@/features/applications/components/dashboard/applications-page";

export default function Page() {
  // Reads the URL (status, filters, the open application): Cache Components needs the boundary.
  return (
    <Suspense>
      <ApplicationsPage />
    </Suspense>
  );
}
