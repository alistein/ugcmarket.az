"use client";

import { Suspense } from "react";
import { TeamPage } from "@/features/team/components/team-page";

export default function Page() {
  // Reads the URL (the open row, the invite dialog): Cache Components needs the boundary.
  return (
    <Suspense>
      <TeamPage />
    </Suspense>
  );
}
