import type { Metadata } from "next";
import { Suspense } from "react";

import { ClientIsland } from "@/components/client-island";
import { ExploreView } from "@/components/necro/explore-view";

export const metadata: Metadata = {
  title: "Explore",
  description: "Every coin launched on Necrolock (NecroLock #4 on Base, NecroLock #1 on BNB Chain, NecroLock #4 on Robinhood Chain, NecroLock #1 on Arbitrum) on Bankr's Launch SDK: newest, market cap and 24h volume, across every pair.",
};

export default function ExplorePage() {
  return (
    <ClientIsland fallback={<div className="min-h-[70vh]" />}>
      <Suspense fallback={<div className="min-h-[70vh]" />}>
        <ExploreView />
      </Suspense>
    </ClientIsland>
  );
}
