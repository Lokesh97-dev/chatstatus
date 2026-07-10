// Pure content transforms: HTML → text extraction and text → chunking.
// No I/O here — fetching lives in services/crawler, indexing in services/retrieval.
import * as cheerio from "cheerio";

export interface CrawledPage {
  url: string;
  title: string;
  text: string;
}

export function normalizeUrl(raw: string, base: string): string | null {
  try {
    const u = new URL(raw, base);
    if (u.protocol !== "http:" && u.protocol !== "https:") return null;
    u.hash = "";
    // Skip obvious non-HTML assets
    if (/\.(png|jpe?g|gif|svg|webp|ico|css|js|mjs|json|xml|pdf|zip|gz|mp4|mp3|woff2?|ttf)$/i.test(u.pathname)) {
      return null;
    }
    return u.toString();
  } catch {
    return null;
  }
}

export function extractPage(html: string, url: string): { title: string; text: string; links: string[] } {
  const $ = cheerio.load(html);
  $("script, style, noscript, svg, iframe, template").remove();

  const title =
    $("title").first().text().trim() ||
    $("h1").first().text().trim() ||
    url;

  const scope = $("main").length ? $("main") : $("article").length ? $("article") : $("body");
  const text = scope
    .text()
    .replace(/\s+/g, " ")
    .trim();

  const links: string[] = [];
  $("a[href]").each((_, el) => {
    const href = $(el).attr("href");
    if (!href) return;
    const normalized = normalizeUrl(href, url);
    if (normalized) links.push(normalized);
  });

  return { title, text, links };
}

/** Split text into ~`size`-char chunks on paragraph/sentence boundaries. */
export function chunkText(text: string, size = 1200, overlap = 150): string[] {
  const clean = text.replace(/\s+/g, " ").trim();
  if (clean.length <= size) return clean ? [clean] : [];

  const chunks: string[] = [];
  let startIdx = 0;
  while (startIdx < clean.length) {
    let end = Math.min(startIdx + size, clean.length);
    if (end < clean.length) {
      // Prefer to break at a sentence end within the last 200 chars of the window
      const window = clean.slice(startIdx, end);
      const lastStop = Math.max(window.lastIndexOf(". "), window.lastIndexOf("? "), window.lastIndexOf("! "));
      if (lastStop > size - 300) end = startIdx + lastStop + 1;
    }
    chunks.push(clean.slice(startIdx, end).trim());
    if (end >= clean.length) break;
    startIdx = Math.max(end - overlap, startIdx + 1);
  }
  return chunks.filter((c) => c.length > 0);
}
