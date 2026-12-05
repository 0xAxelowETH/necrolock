/**
 * Pair logos served from our own domain. Coinbase's equity icons (metadata.coinbase.com) are blocked by some ISPs,
 * which left tokenized-stock pairs without logos; the server fetches the registered logo and the edge caches it for a
 * day. Only addresses in the quote registry are served, so this is not an open image proxy.
 */
import { QUOTE_ASSETS } from "@/lib/quote-assets";

const BY_ADDRESS = new Map(QUOTE_ASSETS.filter((q) => q.logoUrl).map((q) => [q.address.toLowerCase(), q.logoUrl!]));
const ALLOWED_HOSTS = new Set(["metadata.coinbase.com", "coin-images.coingecko.com", "assets.coingecko.com"]);

export async function GET(_request: Request, ctx: RouteContext<"/api/pair-logo/[address]">) {
  const { address } = await ctx.params;
  const url = BY_ADDRESS.get(address.toLowerCase());
  if (!url || !ALLOWED_HOSTS.has(new URL(url).host)) return new Response("Not found", { status: 404 });
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000) });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/")) return new Response("Logo unavailable", { status: 502 });
    return new Response(await res.arrayBuffer(), {
      headers: { "content-type": type, "cache-control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800" },
    });
  } catch {
    return new Response("Logo unavailable", { status: 502 });
  }
}
