"use client";

import { Suspense } from "react";
import { BrandHome } from "@/features/brands/components/brand-home";

export default function Page() {
  // Reads the URL (?period=): Cache Components needs the boundary.
  return (
    <Suspense>
      <BrandHome />
    </Suspense>
  );
}
