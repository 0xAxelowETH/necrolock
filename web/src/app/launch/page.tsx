import type { Metadata } from "next";

import { ClientIsland } from "@/components/client-island";
import { LaunchView } from "@/components/necro/launch-view";

export const metadata: Metadata = {
  title: "Launch a coin",
  description: "Launch a coin on Base, BNB Chain, Robinhood Chain or Arbitrum from your own wallet on Necrolock (NecroLock #4 on Base, NecroLock #1 on BNB Chain, NecroLock #4 on Robinhood Chain, NecroLock #1 on Arbitrum) on Bankr's Launch SDK: one transaction, locked liquidity, an address ending in dead.",
};

export default function LaunchPage() {
  return (
    <ClientIsland fallback={<div className="min-h-[70vh]" />}>
      <LaunchView />
    </ClientIsland>
  );
}
