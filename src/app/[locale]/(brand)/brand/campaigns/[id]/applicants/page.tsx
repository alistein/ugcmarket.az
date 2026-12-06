"use client";

import { useParams } from "next/navigation";
import { useEffect } from "react";
import { useRouter } from "@/i18n/navigation";

/** The per-listing applicant grid moved into the inbox: old links land there, filtered by the listing. */
export default function Page() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  useEffect(() => {
    router.replace(`/brand/applications?campaign=${encodeURIComponent(id)}`);
  }, [id, router]);
  return null;
}
