/** Branding for NecroLock's Robinhood Chain launchpad (its number is read on chain, see lib/pad-branding.ts). */
import { robinhood } from "viem/chains";
import { connection } from "next/server";

import { padBranding } from "@/lib/pad-branding";

export async function GET() {
  await connection(); // read on request, never baked in at build
  return padBranding("robinhood", robinhood, process.env.ROBINHOOD_RPC_URL);
}
