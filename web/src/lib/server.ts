import { cacheLife } from "next/cache";
import { isAddress } from "viem";

import { bankrRead } from "./bankr";
import { hiddenTokens } from "./config";
import { NETS } from "./networks";

/**
 * Server-side read for link previews: the coin's indexed row from Bankr, looked up on Base, BNB Chain, Robinhood Chain, then Arbitrum (null for
 * unknown or moderated coins). Cached for minutes.
 */
export async function readLaunchForMetadata(address: string) {
  "use cache";
  cacheLife("minutes");
  if (!isAddress(address, { strict: false }) || hiddenTokens.has(address.toLowerCase())) return null;
  for (const net of NETS) {
    const row = await bankrRead(net)
      .index.launch(address)
      .catch(() => null);
    if (row) return { ...row, net };
  }
  return null;
}
