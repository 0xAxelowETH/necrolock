/**
 * Branding for a NecroLock launchpad whose number is only known once it is registered (Robinhood Chain, Arbitrum), in
 * the format other pads use. The number is looked up on chain: the newest pad whose operator is ours.
 * Base and BNB Chain have fixed numbers and use static files (public/launchpad/base.json, bnb.json).
 */
import { bankrLaunchpadRegistryAbi } from "@bankr/launch-sdk";
import { createPublicClient, http, type Chain } from "viem";

const REGISTRY = "0x893Bfef8dD523e9cf28f91498eE305Cbeb37ac80";
const OPERATOR = "0x825317771a45b2e6a063105d6f7cbfeeb40bdead";

async function ourPadId(chain: Chain, rpc: string | undefined): Promise<number | null> {
  const client = createPublicClient({ chain, transport: http(rpc) });
  const count = Number(await client.readContract({ address: REGISTRY, abi: bankrLaunchpadRegistryAbi, functionName: "launchpadCount" }));
  for (let id = count; id >= 1 && id > count - 50; id--) {
    const pad = (await client.readContract({ address: REGISTRY, abi: bankrLaunchpadRegistryAbi, functionName: "getLaunchpad", args: [BigInt(id)] })) as {
      operator: string;
    };
    if (pad.operator.toLowerCase() === OPERATOR) return id;
  }
  return null;
}

export async function padBranding(key: string, chain: Chain, rpc: string | undefined) {
  const id = await ourPadId(chain, rpc).catch(() => null);
  const body = {
    chain: key,
    description: "Launch a coin in one transaction, straight into Uniswap v4. Every address ends in dead and its liquidity is locked for good.",
    external_url: "https://necrolock.fun",
    image: "https://necrolock.fun/logo.png",
    launchpadId: id,
    // The name alone: registries and monitors show the pad number next to it themselves.
    name: "NecroLock",
    website: "https://necrolock.fun",
  };
  return Response.json(body, {
    // Short while the pad isn't registered yet, a day once it is (the number never changes).
    headers: { "cache-control": id ? "public, max-age=3600, s-maxage=86400" : "public, max-age=60, s-maxage=60" },
  });
}
