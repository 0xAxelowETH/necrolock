/**
 * Cached proxy for GeckoTerminal's public API (Base and BNB Chain pools). Browsers called it directly and hit its ~30 requests
 * a minute per-IP limit (429), which blanked charts and prices. Responses are cached at Vercel's edge for 30 s (and served
 * stale for 2 more minutes while refreshing), so traffic to GeckoTerminal stays small however many people visit.
 * Only pool reads are forwarded: pools/multi/<ids>, pools/<id>, pools/<id>/trades and pools/<id>/ohlcv/<timeframe>.
 */
/** GeckoTerminal networks we read: Base (default), BNB Chain (`?net=bsc`) Robinhood Chain (`?net=robinhood`) and Arbitrum (`?net=arbitrum`). */
const NETWORKS = new Set(["base", "bsc", "robinhood", "arbitrum"]);
const API = (net: string) => `https://api.geckoterminal.com/api/v2/networks/${net}`;
const ID = "0x[0-9a-fA-F]{40,64}";
const ALLOWED = [
  new RegExp(`^pools/multi/${ID}(,${ID}){0,29}$`),
  new RegExp(`^pools/${ID}$`),
  new RegExp(`^pools/${ID}/trades$`),
  new RegExp(`^pools/${ID}/ohlcv/(minute|hour|day)$`),
  // Token liquidity for the featured pairs (price, total reserve, 24h volume).
  new RegExp(`^tokens/multi/0x[0-9a-fA-F]{40}(,0x[0-9a-fA-F]{40}){0,29}$`),
];
const QUERY_KEYS = new Set(["aggregate", "limit", "currency", "before_timestamp"]);

// Last good answer per URL, per server instance: served when GeckoTerminal rate-limits us.
const lastGood = new Map<string, { body: string; at: number }>();

export async function GET(request: Request, ctx: RouteContext<"/api/gt/[...path]">) {
  const { path } = await ctx.params;
  const joined = decodeURIComponent(path.join("/"));
  if (!ALLOWED.some((re) => re.test(joined))) return Response.json({ error: "Not allowed." }, { status: 400 });

  const incoming = new URL(request.url).searchParams;
  const query = new URLSearchParams();
  for (const [k, v] of incoming) if (QUERY_KEYS.has(k) && /^[a-z0-9_]{1,20}$/i.test(v)) query.set(k, v);
  const net = incoming.get("net") ?? "base";
  if (!NETWORKS.has(net)) return Response.json({ error: "Network not allowed." }, { status: 400 });
  const url = `${API(net)}/${joined}${query.size ? `?${query}` : ""}`;

  const headers = { "content-type": "application/json", "cache-control": "public, s-maxage=30, stale-while-revalidate=120" };
  try {
    const res = await fetch(url, { headers: { accept: "application/json" }, signal: AbortSignal.timeout(12_000) });
    const body = await res.text();
    if (res.ok) {
      lastGood.set(url, { body, at: Date.now() });
      if (lastGood.size > 500) lastGood.delete(lastGood.keys().next().value!);
      return new Response(body, { status: 200, headers });
    }
    const cached = lastGood.get(url);
    if (cached && Date.now() - cached.at < 10 * 60_000) return new Response(cached.body, { status: 200, headers });
    return new Response(body, { status: res.status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
  } catch {
    const cached = lastGood.get(url);
    if (cached) return new Response(cached.body, { status: 200, headers });
    return Response.json({ error: "GeckoTerminal unavailable." }, { status: 502, headers: { "cache-control": "no-store" } });
  }
}
