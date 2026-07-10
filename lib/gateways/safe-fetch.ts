// SSRF-guarded HTTP fetch, shared by every feature that requests user-supplied
// URLs (uptime checks, site crawls). Blocks loopback/private/link-local targets
// — including cloud metadata endpoints like 169.254.169.254 — and re-validates
// each redirect hop so a public URL can't bounce the request to an internal one.
//
// In development, private targets are allowed so the seeded localhost demo
// monitors keep working. Set ALLOW_PRIVATE_TARGETS=1 to opt in elsewhere.
import { lookup } from "node:dns/promises";
import net from "node:net";

const MAX_REDIRECTS = 5;

function allowPrivateTargets(): boolean {
  return process.env.NODE_ENV !== "production" || process.env.ALLOW_PRIVATE_TARGETS === "1";
}

function isPrivateIPv4(ip: string): boolean {
  const [a, b] = ip.split(".").map(Number);
  return (
    a === 0 || // "this network"
    a === 10 || // RFC 1918
    a === 127 || // loopback
    (a === 100 && b >= 64 && b <= 127) || // CGNAT
    (a === 169 && b === 254) || // link-local + cloud metadata
    (a === 172 && b >= 16 && b <= 31) || // RFC 1918
    (a === 192 && b === 168) || // RFC 1918
    a >= 224 // multicast + reserved
  );
}

function isPrivateIp(ip: string): boolean {
  if (net.isIPv4(ip)) return isPrivateIPv4(ip);
  const low = ip.toLowerCase();
  if (low.startsWith("::ffff:")) {
    const mapped = low.slice(7);
    if (net.isIPv4(mapped)) return isPrivateIPv4(mapped);
  }
  return (
    low === "::" ||
    low === "::1" || // loopback
    low.startsWith("fc") || low.startsWith("fd") || // unique-local fc00::/7
    low.startsWith("fe8") || low.startsWith("fe9") ||
    low.startsWith("fea") || low.startsWith("feb") || // link-local fe80::/10
    low.startsWith("ff") // multicast
  );
}

/** Parse + validate a URL, resolving DNS to reject private/internal targets. */
export async function assertPublicUrl(raw: string): Promise<URL> {
  const url = new URL(raw); // throws on malformed input
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Only http and https URLs are allowed");
  }
  if (allowPrivateTargets()) return url;

  let addresses: { address: string }[];
  try {
    addresses = await lookup(url.hostname, { all: true });
  } catch {
    throw new Error(`Could not resolve host ${url.hostname}`);
  }
  if (addresses.length === 0 || addresses.some((a) => isPrivateIp(a.address))) {
    throw new Error("Refusing to fetch a private or internal address");
  }
  return url;
}

/**
 * fetch() with SSRF protection. Follows up to 5 redirects manually,
 * validating every hop. Pass an AbortSignal in `init` for timeouts.
 */
export async function safeFetch(rawUrl: string, init: RequestInit = {}): Promise<Response> {
  let url = await assertPublicUrl(rawUrl);
  for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
    const res = await fetch(url, { ...init, redirect: "manual" });
    if (res.status >= 300 && res.status < 400) {
      const location = res.headers.get("location");
      if (!location) return res;
      await res.arrayBuffer().catch(() => undefined);
      url = await assertPublicUrl(new URL(location, url).toString());
      continue;
    }
    return res;
  }
  throw new Error("Too many redirects");
}
