import { pinMetadata } from "@/lib/metadata-pin";

/**
 * Pins a coin's metadata JSON to IPFS through Pinata and returns its ipfs:// link, which the launch stores on chain.
 * Fields are the ones Bankr reads (name, symbol, description, image, external_url, tweet_url) plus telegram.
 * Browsers: same-origin only. Agents/scripts (no Origin header): allowed. Size-capped, per-IP rate limited (20 per
 * 10 minutes); PINATA_JWT stays server-side. `image` must be an ipfs:// or https:// link. The pinning itself lives in
 * lib/metadata-pin.ts (the agent launch builder calls it directly).
 */
const MAX_REQUEST_BYTES = 8 * 1024;
const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 20;
const hits = new Map<string, number[]>();

function rateLimited(key: string) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  const limited = recent.length >= RATE_MAX;
  if (!limited) recent.push(now);
  hits.set(key, recent);
  return limited;
}

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function POST(request: Request) {
  if (!process.env.PINATA_JWT) return fail("Metadata uploads are not configured.", 501);

  // Browsers must be on this site (they always send Origin on a cross-site POST). Agents and scripts (no Origin,
  // e.g. the necrolock skill's metadata.ts) are allowed, under the same per-IP rate limit.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  if (origin) {
    let sameOrigin = false;
    try {
      sameOrigin = !!host && new URL(origin).host === host;
    } catch {
      sameOrigin = false;
    }
    if (!sameOrigin) return fail("Only accepted from this site, or from a script or agent.", 403);
  }

  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || request.headers.get("x-real-ip") || "local";
  if (rateLimited(ip)) return fail("Too many requests. Wait a few minutes and try again.", 429);
  if (Number(request.headers.get("content-length")) > MAX_REQUEST_BYTES) return fail("Metadata is too large.", 413);

  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return fail("Invalid JSON.", 400);
  }

  const pinned = await pinMetadata(body);
  return "uri" in pinned ? Response.json({ uri: pinned.uri }) : fail(pinned.error, pinned.status);
}
