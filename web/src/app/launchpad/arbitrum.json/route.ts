/** Branding for NecroLock's Arbitrum launchpad (its number is read on chain, see lib/pad-branding.ts). */
import { arbitrum } from "viem/chains";
import { connection } from "next/server";

import { padBranding } from "@/lib/pad-branding";

export async function GET() {
  await connection(); // read on request, never baked in at build (the pad may not exist yet)
  return padBranding("arbitrum", arbitrum, process.env.ARBITRUM_RPC_URL || "https://arbitrum-one-rpc.publicnode.com");
}
