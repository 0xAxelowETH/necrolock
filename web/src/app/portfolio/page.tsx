import type { Metadata } from "next";

import { ClientIsland } from "@/components/client-island";
import { PortfolioView } from "@/components/necro/portfolio-view";

export const metadata: Metadata = {
  title: "Portfolio",
  description: "Your Necrolock coins, your launches, and the Bankr fees you can claim.",
};

export default function PortfolioPage() {
  return (
    <ClientIsland fallback={<div className="min-h-[70vh]" />}>
      <PortfolioView />
    </ClientIsland>
  );
}
