/**
 * Pins a coin's metadata JSON (the fields Bankr reads: name, symbol, description, image, external_url, tweet_url, plus
 * telegram) to IPFS through Pinata. With `chain` and `deployer` it also writes the fields Bankr's own launches carry
 * (attributes launch_provider / chain, initial_deployer, initial_fee_recipient): the one third-party pad launch
 * whose logo Bankr's index shows (pad #11, 2026-12-03) has them, the plain ones don't. Addresses are lowercase like
 * pad #11's; the deployer is whoever sends the launch (the operator on gasless launches), the fee recipient the user.
 * An https:// logo is first copied to IPFS too (lib/image-pin.ts). Shared by POST /api/metadata (browsers, scripts) and the agent launch builder,
 * which calls it directly: going through HTTP made every agent launch share the server's own IP in the metadata rate
 * limit. The same metadata always gives the same CID, so answers are cached and a retried launch doesn't pin again.
 */
import { pinImageFromUrl } from "@/lib/image-pin";

const LIMITS = { name: 100, symbol: 20, description: 600, url: 256 } as const;
const TTL_MS = 60 * 60_000;
const cache = new Map<string, { at: number; uri: string }>();

const str = (v: unknown, max: number) => (typeof v === "string" ? v.trim().slice(0, max) : "");
const httpsUrl = (v: unknown) => {
  const s = str(v, LIMITS.url);
  if (!s) return undefined;
  try {
    const u = new URL(s);
    return u.protocol === "https:" ? u.toString() : undefined;
  } catch {
    return undefined;
  }
};

const CHAINS = new Set(["base", "bnb", "robinhood", "arbitrum"]);

export type PinResult = { uri: string } | { error: string; status: number };

const addr = (v: unknown) => (typeof v === "string" && /^0x[0-9a-fA-F]{40}$/.test(v) ? v.toLowerCase() : undefined);

/** `deployer` sends the launch (the index's `launcher`); `feeRecipient` defaults to it (differs on gasless launches). */
function bankrFields(chain: unknown, deployer: unknown, feeRecipient?: unknown) {
  const net = typeof chain === "string" && CHAINS.has(chain) ? chain : undefined;
  // Lowercase, as pad #11's launches write it. On 2026-12-04 every Base launch with an index imageUrl had a lowercase
  // initial_deployer equal to its launcher; ours were checksummed and got none (suspected index check, unconfirmed).
  const who = addr(deployer);
  const payee = addr(feeRecipient) ?? who;
  if (!net && !who) return {};
  return {
    attributes: [{ trait_type: "launch_provider", value: "bankr" }, ...(net ? [{ trait_type: "chain", value: net }] : [])],
    ...(who ? { initial_deployer: { address: who }, initial_fee_recipient: { address: payee } } : {}),
  };
}

export async function pinMetadata(input: Record<string, unknown>): Promise<PinResult> {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) return { error: "Metadata uploads are not configured.", status: 501 };

  const name = str(input.name, LIMITS.name);
  const symbol = str(input.symbol, LIMITS.symbol);
  if (!name || !symbol) return { error: "Name and ticker are required.", status: 400 };
  const imageArg = str(input.image, LIMITS.url);
  if (imageArg && !/^ipfs:\/\/[a-zA-Z0-9]{32,128}$/.test(imageArg) && !httpsUrl(imageArg)) return { error: "Image must be an ipfs:// or https:// link.", status: 400 };
  // An https logo is copied onto IPFS first: metadata can't change after launch, so a logo left on someone else's host
  // would vanish for good the day that link dies.
  let image = imageArg;
  if (imageArg && !imageArg.startsWith("ipfs://")) {
    const pinned = await pinImageFromUrl(imageArg, jwt);
    if (!("uri" in pinned)) return pinned;
    image = pinned.uri;
  }

  const metadata = Object.fromEntries(
    Object.entries({
      name,
      symbol,
      description: str(input.description, LIMITS.description) || undefined,
      image: image || undefined,
      external_url: httpsUrl(input.external_url),
      tweet_url: httpsUrl(input.tweet_url),
      telegram: httpsUrl(input.telegram),
      ...bankrFields(input.chain, input.deployer, input.fee_recipient),
    }).filter(([, v]) => v !== undefined),
  );
  const body = JSON.stringify(metadata);
  const hit = cache.get(body);
  if (hit && Date.now() - hit.at < TTL_MS) return { uri: hit.uri };

  const form = new FormData();
  const fileName = `necrolock-${symbol.toLowerCase().replace(/[^a-z0-9]/g, "") || "coin"}.json`;
  form.append("file", new Blob([body], { type: "application/json" }), fileName);
  form.append("network", "public");
  form.append("name", fileName);

  let res: Response;
  try {
    res = await fetch("https://uploads.pinata.cloud/v3/files", {
      method: "POST",
      headers: { Authorization: `Bearer ${jwt}` },
      body: form,
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return { error: "The IPFS provider didn't respond. Try again.", status: 502 };
  }
  if (!res.ok) return { error: "The IPFS upload failed. Try again.", status: 502 };
  const json = (await res.json().catch(() => null)) as { data?: { cid?: unknown } } | null;
  const cid = json?.data?.cid;
  if (typeof cid !== "string" || !/^[a-zA-Z0-9]{32,128}$/.test(cid)) return { error: "Unexpected response from the IPFS provider.", status: 502 };
  const uri = `ipfs://${cid}`;
  cache.set(body, { at: Date.now(), uri });
  if (cache.size > 2_000) cache.delete(cache.keys().next().value!);
  return { uri };
}
