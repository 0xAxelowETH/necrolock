/**
 * A coin's logo served from our own domain. In the browser the logo took three slow hops (chain read for the metadata
 * link, IPFS JSON, then the image) and often never arrived; here the server resolves it once and the edge caches it.
 * Only https images up to 2 MB are served, and private or IP-literal hosts are refused, so this is not an open proxy.
 *
 * Speed: public IPFS gateways are raced in parallel (ipfs.io, dweb.link and friends now answer 429 to servers, and
 * Pinata's public gateway can take 4–8 s), and the image is shrunk to a 256 px WebP, since logos show at 24–96 px.
 */
import { isAddress, type Address } from "viem";

import { bankrRead, publicClientOf } from "@/lib/bankr";
import { netFrom, type Net } from "@/lib/networks";

const metadataUriAbi = [{ type: "function", name: "metadataUri", stateMutability: "view", inputs: [], outputs: [{ type: "string" }] }] as const;

// Our own Pinata gateway first: it serves everything pinned through necrolock.fun (restricted to our pins), fast and
// without public rate limits. The public ones race beside it for logos pinned elsewhere.
// The dedicated gateway's URL lives only in the env (PINATA_GATEWAY_URL), so the public code doesn't hand out its bandwidth.
const PINATA_GATEWAY = process.env.PINATA_GATEWAY_URL?.trim().replace(/\/?$/, "/");
const GATEWAYS = [...(PINATA_GATEWAY ? [PINATA_GATEWAY] : []), "https://ipfs.filebase.io/ipfs/", "https://gateway.pinata.cloud/ipfs/", "https://ipfs.io/ipfs/"];
const LOGO_PX = 256;
const MAX_BYTES = 2 * 1024 * 1024;
const CACHE_OK = "public, max-age=3600, s-maxage=86400, stale-while-revalidate=604800";
const CACHE_MISS = "public, max-age=300, s-maxage=600";

/** https URLs for a link, one per IPFS gateway when it is an ipfs:// link (or a gateway URL). */
function candidates(uri: string | undefined): string[] {
  if (!uri) return [];
  const cid = uri.startsWith("ipfs://") ? uri.slice(7) : uri.match(/\/ipfs\/(.+)$/)?.[1];
  if (cid) return GATEWAYS.map((g) => g + cid.replace(/^ipfs\//, ""));
  return isSafeUrl(uri) ? [uri] : [];
}

function isSafeUrl(raw: string) {
  try {
    const u = new URL(raw);
    if (u.protocol !== "https:") return false;
    const host = u.hostname;
    return !(host === "localhost" || host.endsWith(".local") || host.endsWith(".internal") || /^[\d.]+$/.test(host) || host.includes(":"));
  } catch {
    return false;
  }
}

/** The first good answer among `urls`, all requested at once; the losers are aborted. */
async function firstOk(urls: string[], accept: (res: Response) => boolean) {
  if (urls.length === 0) return null;
  const ctrl = new AbortController();
  const timeout = AbortSignal.timeout(7_000);
  try {
    return await Promise.any(
      urls.map(async (url) => {
        const res = await fetch(url, { signal: AbortSignal.any([ctrl.signal, timeout]), redirect: "follow" });
        if (!res.ok || !accept(res)) throw new Error(`${res.status}`);
        return res;
      }),
    );
  } catch {
    return null;
  } finally {
    // Let the winner's body stream; abort only the others once it has been read (see resolve()).
    queueMicrotask(() => setTimeout(() => ctrl.abort(), 10_000));
  }
}

/** A 256 px WebP of the logo, or the original bytes when sharp isn't available or can't read it (e.g. SVG/GIF). */
async function shrink(bytes: ArrayBuffer, type: string): Promise<{ bytes: ArrayBuffer; type: string }> {
  if (!/^image\/(png|jpe?g|webp)$/.test(type) || bytes.byteLength < 24_000) return { bytes, type };
  try {
    const sharp = (await import("sharp")).default;
    const out = await sharp(Buffer.from(bytes)).resize(LOGO_PX, LOGO_PX, { fit: "cover" }).webp({ quality: 86 }).toBuffer();
    return { bytes: out.buffer.slice(out.byteOffset, out.byteOffset + out.byteLength) as ArrayBuffer, type: "image/webp" };
  } catch {
    return { bytes, type };
  }
}

const missing = () => new Response("No logo", { status: 404, headers: { "cache-control": CACHE_MISS } });

/** Warm-instance cache so repeat requests skip the chain read and gateways (the edge cache covers the rest). */
/** `failed`: the chain read or a fetch threw (not "this coin has no logo"); such a miss is retried, never cached. */
type Hit = { bytes: ArrayBuffer; type: string; at: number } | { bytes: null; at: number; failed?: string };

/** A one-line reason for a failure, with any URL removed (RPC URLs carry API keys). */
const reason = (e: unknown) => {
  const err = e as { name?: string; shortMessage?: string; details?: string; message?: string };
  return `${err.name ?? "Error"}: ${err.shortMessage ?? err.message ?? ""} ${err.details ?? ""}`.replace(/https?:\/\/\S+/g, "<url>").replace(/\s+/g, " ").trim().slice(0, 200);
};
const memo = new Map<string, Hit>();
const HIT_TTL = 6 * 3600_000;
const MISS_TTL = 10 * 60_000;

function serve(hit: Hit) {
  if (!hit.bytes && hit.failed) return new Response(`Logo unavailable, try again (${hit.failed})`, { status: 503, headers: { "cache-control": "no-store" } });
  if (!hit.bytes) return missing();
  return new Response(hit.bytes.slice(0), {
    headers: {
      "content-type": hit.type,
      "cache-control": CACHE_OK,
      "x-content-type-options": "nosniff",
      "content-security-policy": "default-src 'none'; style-src 'unsafe-inline'",
    },
  });
}

export async function GET(request: Request, ctx: RouteContext<"/api/coin-logo/[address]">) {
  const net = netFrom(new URL(request.url).searchParams.get("chain"));
  const { address } = await ctx.params;
  if (!isAddress(address)) return new Response("Bad address", { status: 400 });
  const key = `${net}:${address.toLowerCase()}`;
  const cached = memo.get(key);
  if (cached && Date.now() - cached.at < (cached.bytes ? HIT_TTL : MISS_TTL)) return serve(cached);
  const hit = await resolve(address as Address, net);
  if (memo.size > 500) memo.delete(memo.keys().next().value!);
  if (hit.bytes || !hit.failed) memo.set(key, hit);
  return serve(hit);
}

async function resolve(address: Address, net: Net): Promise<Hit> {
  const none: Hit = { bytes: null, at: Date.now() };
  try {
    // Base: through the SDK. BNB Chain: the token's own metadataUri(), which the SDK's reader doesn't serve there.
    const metadataUri =
      net === "base"
        ? (await bankrRead().metadataAdmin.get(address)).metadataUri
        : await publicClientOf(net).readContract({ address, abi: metadataUriAbi, functionName: "metadataUri" });
    // A coin with no metadata link or no image has no logo (cached as a 404). Gateways that time out or refuse are a
    // temporary failure (503, never cached): caching those as "no logo" kept a coin's logo away for 10 minutes.
    const metaUrls = candidates(metadataUri);
    if (metaUrls.length === 0) return none;
    const meta = await firstOk(metaUrls, () => true);
    if (!meta) return { ...none, failed: "metadata unreachable" };
    const json = (await meta.json().catch(() => null)) as { image?: string } | null;
    const imgUrls = candidates(json?.image);
    if (imgUrls.length === 0) return none;
    const img = await firstOk(imgUrls, (r) => (r.headers.get("content-type") ?? "").startsWith("image/"));
    if (!img) return { ...none, failed: "image unreachable" };
    const raw = await img.arrayBuffer();
    if (raw.byteLength > MAX_BYTES) return none;
    const { bytes, type } = await shrink(raw, img.headers.get("content-type")!.split(";")[0].trim());
    return { bytes, type, at: Date.now() };
  } catch (e) {
    // RPC or fetch error: temporary, so the next request tries again instead of a cached "no logo"
    return { bytes: null, at: Date.now(), failed: reason(e) };
  }
}
