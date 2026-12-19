"use client";

import { Suspense } from "react";
import { MyApplications } from "@/features/applications/components/my-applications";

// MyApplications reads ?open= with useSearchParams, so it sits under Suspense (Next 16 + Cache Components).
export default function Page() {
  return (
    <Suspense>
      <MyApplications />
    </Suspense>
  );
}
