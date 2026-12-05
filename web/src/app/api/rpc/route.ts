/**
 * Read-only RPC proxy for Base (default), BNB Chain (`?chain=bnb`) Robinhood Chain (`?chain=robinhood`) and Arbitrum (`?chain=arbitrum`). The browser talks to necrolock.fun/api/rpc; the server forwards to the provider RPC.
 * Why: some ISPs block provider RPC domains (api.developer.coinbase.com is TLS-intercepted on Telkomsel), which left
 * every on-chain read in the browser failing, and the provider key stays off the client.
 *
 * Only read methods are forwarded (no eth_sendRawTransaction: wallets send transactions themselves), same-origin only,
 * body size capped, per-IP rate limited.
 */
import { rpcHeaders } from "@/lib/networks";

/** Upstreams per network (`?chain=bnb` for BNB Chain; Base by default). */
const UPSTREAMS: Record<string, [string, string]> = {
  // publicnode takes the site's 50-call batches; mainnet.base.org caps at 25 calls a second and answers 429.
  base: [process.env.BASE_RPC_URL || "https://base-rpc.publicnode.com", "https://base-rpc.publicnode.com"],
  bnb: [process.env.BSC_RPC_URL || "https://bsc-rpc.publicnode.com", "https://bsc-dataseed.bnbchain.org"],
  robinhood: [process.env.ROBINHOOD_RPC_URL || "https://rpc.mainnet.chain.robinhood.com", "https://rpc.mainnet.chain.robinhood.com"],
  arbitrum: [process.env.ARBITRUM_RPC_URL || "https://arbitrum-one-rpc.publicnode.com", "https://arb1.arbitrum.io/rpc"],
};
const MAX_BYTES = 64 * 1024;
const MAX_BATCH = 50;
const ALLOWED = new Set([
  "eth_chainId",
  "eth_blockNumber",
  "eth_call",
  "eth_estimateGas",
  "eth_getBalance",
  "eth_getBlockByNumber",
  "eth_getCode",
  "eth_getStorageAt",
  "eth_getTransactionByHash",
  "eth_getTransactionReceipt",
  "eth_getTransactionCount",
  "eth_gasPrice",
  "eth_maxPriorityFeePerGas",
  "eth_feeHistory",
  "net_version",
]);

const RATE_WINDOW_MS = 60_000;
const RATE_MAX = 600;
const hits = new Map<string, number[]>();
function rateLimited(key: string) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  const limited = recent.length >= RATE_MAX;
  if (!limited) recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5_000) for (const [k, v] of hits) if (v.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(k);
  return limited;
}

type RpcRequest = { jsonrpc?: string; id?: unknown; method?: unknown; params?: unknown };
const rpcError = (id: unknown, code: number, message: string) => ({ jsonrpc: "2.0", id: id ?? null, error: { code, message } });

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let sameOrigin = false;
  try {
    sameOrigin = !!origin && !!host && new URL(origin).host === host;
  } catch {
    sameOrigin = false;
  }
  if (!sameOrigin) return Response.json(rpcError(null, -32000, "Only accepted from this site."), { status: 403 });

  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || request.headers.get("x-real-ip") || "local";
  if (rateLimited(ip)) return Response.json(rpcError(null, -32005, "Rate limited."), { status: 429 });

  const raw = await request.text();
  if (raw.length > MAX_BYTES) return Response.json(rpcError(null, -32600, "Request too large."), { status: 413 });

  let body: RpcRequest | RpcRequest[];
  try {
    body = JSON.parse(raw) as RpcRequest | RpcRequest[];
  } catch {
    return Response.json(rpcError(null, -32700, "Parse error."), { status: 400 });
  }
  const calls = Array.isArray(body) ? body : [body];
  if (calls.length === 0 || calls.length > MAX_BATCH) return Response.json(rpcError(null, -32600, "Invalid batch."), { status: 400 });
  const refused = calls.find((c) => typeof c.method !== "string" || !ALLOWED.has(c.method));
  if (refused) return Response.json(rpcError(refused.id, -32601, `Method not allowed: ${String(refused.method)}`), { status: 400 });

  const [UPSTREAM, FALLBACK] = UPSTREAMS[new URL(request.url).searchParams.get("chain") ?? "base"] ?? UPSTREAMS.base;
  for (const url of [UPSTREAM, FALLBACK]) {
    try {
      const res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...rpcHeaders(url) }, body: raw, signal: AbortSignal.timeout(15_000) });
      if (!res.ok && url !== FALLBACK) continue;
      return new Response(await res.text(), { status: res.status, headers: { "content-type": "application/json", "cache-control": "no-store" } });
    } catch {
      if (url === FALLBACK) break;
    }
  }
  return Response.json(rpcError(Array.isArray(body) ? null : body.id, -32603, "Upstream RPC unavailable."), { status: 502 });
}
