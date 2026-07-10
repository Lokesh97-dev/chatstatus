// Site crawling: fetches pages through the SSRF-guarded gateway and turns
// them into CrawledPage records via the pure extractors in domain/content.
import { safeFetch } from "@/lib/gateways/safe-fetch";
import {
  extractPage,
  normalizeUrl,
  type CrawledPage,
} from "@/lib/domain/content";

export type { CrawledPage };

const FETCH_TIMEOUT_MS = 10_000;
const POLITENESS_DELAY_MS = 100;
const USER_AGENT = "BeaconBot/1.0 (+https://usebeacon.app; site indexer)";

async function fetchHtml(url: string): Promise<string | null> {
  try {
    const res = await safeFetch(url, {
      signal: AbortSignal.timeout(FETCH_TIMEOUT_MS),
      headers: { "user-agent": USER_AGENT, accept: "text/html,application/xhtml+xml" },
    });
    if (!res.ok) return null;
    const type = res.headers.get("content-type") || "";
    if (!type.includes("html")) return null;
    return await res.text();
  } catch {
    return null;
  }
}

const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));

/**
 * Same-origin breadth-first crawl starting at `startUrl`, up to `maxPages`.
 * Returns pages that produced meaningful text.
 */
export async function crawlSite(startUrl: string, maxPages: number): Promise<CrawledPage[]> {
  const start = normalizeUrl(startUrl, startUrl);
  if (!start) throw new Error("Invalid URL");
  const origin = new URL(start).origin;

  const queue: string[] = [start];
  const seen = new Set<string>([start]);
  const pages: CrawledPage[] = [];

  while (queue.length > 0 && pages.length < maxPages) {
    const url = queue.shift()!;
    const html = await fetchHtml(url);
    if (html) {
      const { title, text, links } = extractPage(html, url);
      if (text.length > 80) pages.push({ url, title, text });
      for (const link of links) {
        if (seen.has(link)) continue;
        if (!link.startsWith(origin)) continue;
        seen.add(link);
        if (seen.size <= maxPages * 5) queue.push(link);
      }
    }
    if (queue.length > 0) await sleep(POLITENESS_DELAY_MS);
  }

  return pages;
}
