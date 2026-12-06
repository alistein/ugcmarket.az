"use client";

import { Suspense } from "react";
import { ListingsPage } from "@/features/campaigns/components/dashboard/listings-page";

export default function Page() {
  // Reads the URL (filters, the open listing): Cache Components needs the boundary.
  return (
    <Suspense>
      <ListingsPage />
    </Suspense>
  );
}
