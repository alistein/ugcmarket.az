"use client";

import { notFound } from "next/navigation";
import { DashboardShell } from "@/components/dashboard/dashboard-shell";
import { DashboardKit } from "../dashboard-kit";

/**
 * The brand dashboard shell (sidebar, phone tab bar) around the sample dashboard, without signing in as a
 * brand. Dev only, same rule as /ui-kit. The brand name and logo are empty here: nobody is signed in.
 */
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.NEXT_PUBLIC_SHOW_UI_KIT !== "1") notFound();
  return (
    <DashboardShell>
      <DashboardKit bare />
    </DashboardShell>
  );
}
