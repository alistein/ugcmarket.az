"use client";

import { useEffect, useState } from "react";
import { BoostCard, SectionSheet, type SheetSection } from "@/features/creators/components/boost-card";
import type { MyCreator } from "@/features/creators/hooks";

/**
 * The owner's page only: what their profile still misses, each row opening just that part. Gone at 100%.
 * The board's card leads here (/@handle#boost).
 */
export function ProfileProgress({ creator, onAddVideo }: { creator: MyCreator; onAddVideo: () => void }) {
  const [sheet, setSheet] = useState<SheetSection | null>(null);
  // Read once per visit; the hash is the URL's, not state.
  useEffect(() => {
    if (window.location.hash !== "#boost") return;
    const id = requestAnimationFrame(() =>
      document.getElementById("boost")?.scrollIntoView({ block: "start" }),
    );
    return () => cancelAnimationFrame(id);
  }, []);
  return (
    <>
      <BoostCard creator={creator} onPortfolio={onAddVideo} onOpen={setSheet} />
      <SectionSheet creator={creator} section={sheet} onClose={() => setSheet(null)} />
    </>
  );
}
