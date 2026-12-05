import { connection } from "next/server";

import { IMAGE_EXT as EXT, sniffImage } from "@/lib/image-sniff";

/**
 * Optional image upload to IPFS through Pinata. Set PINATA_JWT (server-side only, never
 * NEXT_PUBLIC_) to enable it; otherwise the launch wizard falls back to pasting an image URL.
 *
 * Hardening: same-origin only (Origin must be present and match Host), Content-Length checked
 * before the body is read, the file's magic bytes must match an allowed image type, a small
 * per-IP rate limit, and a non-JSON / unexpected Pinata response is reported cleanly.
 */
const MAX_BYTES = 2 * 1024 * 1024;
/** Multipart overhead allowance on top of the file itself. */
const MAX_REQUEST_BYTES = MAX_BYTES + 64 * 1024;

const RATE_WINDOW_MS = 10 * 60 * 1000;
const RATE_MAX = 10;
const hits = new Map<string, number[]>();

function rateLimited(key: string) {
  const now = Date.now();
  const recent = (hits.get(key) ?? []).filter((t) => now - t < RATE_WINDOW_MS);
  if (recent.length >= RATE_MAX) {
    hits.set(key, recent);
    return true;
  }
  recent.push(now);
  hits.set(key, recent);
  if (hits.size > 5_000) {
    // Best-effort memory bound (per server instance).
    for (const [k, v] of hits) if (v.every((t) => now - t >= RATE_WINDOW_MS)) hits.delete(k);
  }
  return false;
}

const fail = (error: string, status: number) => Response.json({ error }, { status });

export async function GET() {
  await connection(); // read the env at request time, not at build time
  return Response.json({ enabled: Boolean(process.env.PINATA_JWT) });
}

export async function POST(request: Request) {
  const jwt = process.env.PINATA_JWT;
  if (!jwt) return fail("Image uploads are not configured.", 501);

  // Same-origin only: browsers always send Origin on a cross-site or fetch POST.
  const origin = request.headers.get("origin");
  const host = request.headers.get("x-forwarded-host") ?? request.headers.get("host");
  let sameOrigin = false;
  try {
    sameOrigin = !!origin && !!host && new URL(origin).host === host;
  } catch {
    sameOrigin = false;
  }
  if (!sameOrigin) return fail("Uploads are only accepted from this site.", 403);

  const ip = (request.headers.get("x-forwarded-for") ?? "").split(",")[0].trim() || request.headers.get("x-real-ip") || "local";
  if (rateLimited(ip)) return fail("Too many uploads. Wait a few minutes and try again.", 429);

  const length = Number(request.headers.get("content-length"));
  if (!Number.isFinite(length) || length <= 0) return fail("Missing upload size.", 411);
  if (length > MAX_REQUEST_BYTES) return fail("Images must be 2 MB or smaller.", 413);

  let file: FormDataEntryValue | null;
  try {
    file = (await request.formData()).get("file");
  } catch {
    return fail("Invalid form data.", 400);
  }
  if (!(file instanceof File)) return fail("No file provided.", 400);
  if (file.size > MAX_BYTES) return fail("Images must be 2 MB or smaller.", 413);

  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = sniffImage(bytes);
  if (!type) return fail("Use a PNG, JPG, WEBP or GIF image.", 415);

  const body = new FormData();
  const name = `necrolock-logo.${EXT[type]}`;
  body.append("file", new Blob([bytes], { type }), name);
  body.append("network", "public");
  body.append("name", name);

  let res: Response;
  try {
    res = await fetch("https://uploads.pinata.cloud/v3/files", {
      method: "POST",
      headers: { Authorization: `Bearer ${jwt}` },
      body,
      signal: AbortSignal.timeout(20_000),
    });
  } catch {
    return fail("The IPFS provider didn't respond. Try again.", 502);
  }
  if (!res.ok) return fail("The IPFS upload failed. Try again.", 502);

  let json: { data?: { cid?: unknown }; IpfsHash?: unknown };
  try {
    json = (await res.json()) as typeof json;
  } catch {
    return fail("Unexpected response from the IPFS provider.", 502);
  }
  const cid = json?.data?.cid ?? json?.IpfsHash;
  if (typeof cid !== "string" || !/^[a-zA-Z0-9]{32,128}$/.test(cid)) return fail("Unexpected response from the IPFS provider.", 502);
  return Response.json({ uri: `ipfs://${cid}` });
}
