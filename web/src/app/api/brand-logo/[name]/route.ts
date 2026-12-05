/**
 * Bankr's official logo served from our own domain and cached at the edge for a day. A fixed list, raster images
 * only, so this is not an open proxy. (GeckoTerminal and BaseScan block server fetches; the browser loads those.)
 */
const LOGOS: Record<string, string> = {
  bankr: "https://coin-images.coingecko.com/coins/images/52626/large/bankr-static.png",
};

export async function GET(_request: Request, ctx: RouteContext<"/api/brand-logo/[name]">) {
  const { name } = await ctx.params;
  const url = LOGOS[name];
  if (!url) return new Response("Not found", { status: 404 });
  try {
    const res = await fetch(url, { signal: AbortSignal.timeout(10_000), headers: { "user-agent": "Mozilla/5.0 (compatible; logo-fetch)" } });
    const type = res.headers.get("content-type") ?? "";
    if (!res.ok || !type.startsWith("image/") || type.includes("svg")) return new Response("Logo unavailable", { status: 502 });
    return new Response(await res.arrayBuffer(), {
      headers: { "content-type": type, "cache-control": "public, max-age=86400, s-maxage=86400, stale-while-revalidate=604800", "x-content-type-options": "nosniff" },
    });
  } catch {
    return new Response("Logo unavailable", { status: 502 });
  }
}
