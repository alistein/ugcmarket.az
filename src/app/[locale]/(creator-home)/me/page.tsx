"use client";

import { RoleGate } from "@/components/shared/role-gate";
import { MyPage } from "@/features/portfolio/components/my-page";
import { PortfolioSkeleton } from "@/features/portfolio/components/status";

/**
 * /me: the creator's own page is their portfolio at /@handle, so this only leads there (founders, 2026-12-28).
 * In its own route group: under (creator)'s layout the app's header would flash before the page.
 */
export default function Page() {
  return (
    <RoleGate role="creator" fallback={<PortfolioSkeleton />}>
      <MyPage />
    </RoleGate>
  );
}
