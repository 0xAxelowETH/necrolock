/**
 * Copies a logo given as an https:// link onto IPFS (Pinata), so a coin's logo can't vanish when the original host
 * deletes it or a link expires: a coin's metadata can never change after launch. ipfs:// links pass through as is.
 *
 * The server fetches a URL someone else chose, so: https only; every host (redirects included, followed by hand) must
 * resolve to public addresses only; at most 5 MB, read with a running cap; the bytes must be PNG, JPG, GIF or WebP;
 * 10 s overall. Same link → same answer for an hour, so a retried launch doesn't download or pin again.
 */
import { lookup } from "node:dns/promises";
import { isIP } from "node:net";

import { IMAGE_EXT, sniffImage } from "@/lib/image-sniff";

const MAX_BYTES = 5 * 1024 * 1024;
const MAX_REDIRECTS = 3;
const TTL_MS = 60 * 60_000;
const cache = new Map<string, { at: number; uri: string }>();

export type ImagePin = { uri: string } | { error: string; status: number };

/** True for loopback, private, link-local, CGNAT, benchmark, multicast and reserved addresses (v4, v6, v4-mapped v6). */
function isPrivateIp(ip: string): boolean {
  const v4 = ip.startsWith("::ffff:") ? ip.slice(7) : ip;
  if (isIP(v4) === 4) {
    const [a, b] = v4.split(".").map(Number);
    return (
      a === 0 || a === 10 || a === 127 || a >= 224 ||
      (a === 100 && b >= 64 && b <= 127) ||
      (a === 169 && b === 254) ||
      (a === 172 && b >= 16 && b <= 31) ||
      (a === 192 && b === 168) ||
      (a === 192 && b === 0) ||
      (a === 198 && (b === 18 || b === 19))
    );
  }
  const s = ip.toLowerCase();
  return s === "::" || s === "::1" || /^f[cd]/.test(s) || /^fe[89ab]/.test(s) || s.startsWith("ff") || s.startsWith("64:ff9b") || s.startsWith("2001:db8");
}

/** A URL the server may fetch: https, a named public host (no IP literals, no local names) resolving to public IPs only. */
async function checkHost(url: URL): Promise<string | null> {
  if (url.protocol !== "https:") return "The logo link must be https://.";
  if (url.username || url.password) return "The logo link can't carry a login.";
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) || host === "localhost" || /\.(local|internal|localhost|lan|home|corp)$/i.test(host) || !host.includes("."))
    return "The logo link must be on a public website.";
  const addrs = await lookup(host, { all: true }).catch(() => null);
  if (!addrs?.length) return `Couldn't find the website ${host}.`;
  if (addrs.some((a) => isPrivateIp(a.address))) return "The logo link must be on a public website.";
  return null;
}

/** Reads a body with a running byte cap (Content-Length can lie or be missing). */
async function readCapped(res: Response): Promise<Uint8Array | null> {
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > MAX_BYTES) {
      await reader.cancel().catch(() => undefined);
      return null;
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) {
    out.set(c, at);
    at += c.byteLength;
  }
  return out;
}

export async function pinImageFromUrl(link: string, jwt: string): Promise<ImagePin> {
  if (link.startsWith("ipfs://")) return { uri: link };
  const hit = cache.get(link);
  if (hit && Date.now() - hit.at < TTL_MS) return { uri: hit.uri };

  const signal = AbortSignal.timeout(10_000);
  let url: URL;
  try {
    url = new URL(link);
  } catch {
    return { error: "The logo link isn't a valid URL.", status: 400 };
  }

  let res: Response | null = null;
  try {
    for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
      const bad = await checkHost(url);
      if (bad) return { error: bad, status: 400 };
      res = await fetch(url, { redirect: "manual", signal, headers: { accept: "image/png,image/jpeg,image/gif,image/webp,image/*;q=0.8" } });
      if (res.status >= 300 && res.status < 400 && res.headers.get("location")) {
        url = new URL(res.headers.get("location")!, url);
        res.body?.cancel().catch(() => undefined);
        res = null;
        continue;
      }
      break;
    }
  } catch {
    return { error: "Couldn't download the logo (the link didn't answer within 10 s).", status: 400 };
  }
  if (!res) return { error: "The logo link redirects too many times.", status: 400 };
  if (!res.ok) return { error: `Couldn't download the logo: the link answered HTTP ${res.status}. Use a public direct image link.`, status: 400 };
  if (Number(res.headers.get("content-length") ?? 0) > MAX_BYTES) return { error: "The logo is over 5 MB.", status: 400 };

  let bytes: Uint8Array | null;
  try {
    bytes = await readCapped(res);
  } catch {
    return { error: "Couldn't download the logo (the connection dropped).", status: 400 };
  }
  if (!bytes) return { error: "The logo is over 5 MB.", status: 400 };
  const type = sniffImage(bytes);
  if (!type)
    return {
      error: /text\/html/i.test(res.headers.get("content-type") ?? "")
        ? "The logo link opens a web page, not an image. Use the direct image link (it usually ends in .png or .jpg)."
        : "The logo must be a PNG, JPG, GIF or WebP image.",
      status: 400,
    };

  const form = new FormData();
  const name = `necrolock-logo.${IMAGE_EXT[type]}`;
  form.append("file", new Blob([bytes as BlobPart], { type }), name);
  form.append("network", "public");
  form.append("name", name);
  let up: Response;
  try {
    up = await fetch("https://uploads.pinata.cloud/v3/files", { method: "POST", headers: { Authorization: `Bearer ${jwt}` }, body: form, signal: AbortSignal.timeout(20_000) });
  } catch {
    return { error: "The IPFS provider didn't respond. Try again.", status: 502 };
  }
  if (!up.ok) return { error: "The IPFS upload failed. Try again.", status: 502 };
  const json = (await up.json().catch(() => null)) as { data?: { cid?: unknown } } | null;
  const cid = json?.data?.cid;
  if (typeof cid !== "string" || !/^[a-zA-Z0-9]{32,128}$/.test(cid)) return { error: "Unexpected response from the IPFS provider.", status: 502 };
  const uri = `ipfs://${cid}`;
  cache.set(link, { at: Date.now(), uri });
  if (cache.size > 2_000) cache.delete(cache.keys().next().value!);
  return { uri };
}
