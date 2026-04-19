import * as cheerio from "cheerio";

export type ScrapeResult = {
  url: string;
  finalUrl: string;
  title: string;
  description: string;
  text: string;
  links: { href: string; text: string }[];
};

const MAX_BYTES = 2_500_000;
const MAX_TEXT = 14_000;
const TIMEOUT_MS = 12_000;

export async function scrape(inputUrl: string): Promise<ScrapeResult> {
  const url = normalizeUrl(inputUrl);
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), TIMEOUT_MS);

  let res: Response;
  try {
    res = await fetch(url, {
      signal: controller.signal,
      redirect: "follow",
      headers: {
        "user-agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        accept: "text/html,application/xhtml+xml",
        "accept-language": "en",
      },
    });
  } finally {
    clearTimeout(timer);
  }

  if (!res.ok) {
    throw new Error(`Fetch failed: ${res.status} ${res.statusText}`);
  }

  const contentType = res.headers.get("content-type") || "";
  if (!contentType.includes("html") && !contentType.includes("xml")) {
    throw new Error(`Unsupported content type: ${contentType || "unknown"}`);
  }

  const reader = res.body?.getReader();
  if (!reader) throw new Error("No response body");

  const chunks: Uint8Array[] = [];
  let received = 0;
  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    if (!value) continue;
    received += value.byteLength;
    if (received > MAX_BYTES) {
      await reader.cancel();
      break;
    }
    chunks.push(value);
  }
  const buf = Buffer.concat(chunks.map((c) => Buffer.from(c)));
  const html = buf.toString("utf8");

  const $ = cheerio.load(html);
  $("script, style, noscript, svg, iframe, nav, footer, header").remove();

  const title =
    $("title").first().text().trim() ||
    $('meta[property="og:title"]').attr("content") ||
    "";
  const description =
    $('meta[name="description"]').attr("content") ||
    $('meta[property="og:description"]').attr("content") ||
    "";

  const mainNode = $("main").first();
  const articleNode = $("article").first();
  const root = mainNode.length ? mainNode : articleNode.length ? articleNode : $("body");

  const rawText = root
    .find("h1, h2, h3, h4, p, li, blockquote")
    .map((_, el) => $(el).text().replace(/\s+/g, " ").trim())
    .get()
    .filter((t) => t.length > 0)
    .join("\n");

  const text = rawText.slice(0, MAX_TEXT);

  const links = $("a[href]")
    .map((_, el) => {
      const href = $(el).attr("href") || "";
      const text = $(el).text().replace(/\s+/g, " ").trim();
      return { href, text };
    })
    .get()
    .filter(
      (l) =>
        l.text.length > 2 &&
        l.text.length < 80 &&
        (l.href.startsWith("http") || l.href.startsWith("/")),
    )
    .slice(0, 40);

  return {
    url: inputUrl,
    finalUrl: res.url,
    title,
    description,
    text,
    links,
  };
}

function normalizeUrl(u: string): string {
  const trimmed = u.trim();
  if (!trimmed) throw new Error("URL required");
  if (/^https?:\/\//i.test(trimmed)) return trimmed;
  return `https://${trimmed}`;
}
