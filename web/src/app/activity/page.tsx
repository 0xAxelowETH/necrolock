import type { Metadata } from "next";

import { ClientIsland } from "@/components/client-island";
import { ActivityView } from "@/components/necro/activity-view";

export const metadata: Metadata = {
  title: "Activity",
  description: "Every buy and sell on Necrolock coins, live on Base, BNB Chain, Robinhood Chain and Arbitrum: liquidity locked, 24h volume, biggest trades and the most traded coins.",
};

export default function ActivityPage() {
  return (
    <ClientIsland fallback={<div className="min-h-[70vh]" />}>
      <ActivityView />
    </ClientIsland>
  );
}
