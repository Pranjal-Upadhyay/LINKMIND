import { JSDOM } from "jsdom";
import { Readability } from "@mozilla/readability";
import { isSafeExternalUrl } from "./security";

export interface ExtractedArticleData {
  title: string;
  byline?: string;
  siteName?: string;
  excerpt?: string;
  textContent: string;
  isAccessible: boolean;
  errorMessage?: string;
}

export async function extractArticle(rawUrl: string): Promise<ExtractedArticleData> {
  const ssrfCheck = isSafeExternalUrl(rawUrl);
  if (!ssrfCheck.safe) {
    return {
      title: "Blocked URL",
      textContent: "",
      isAccessible: false,
      errorMessage: ssrfCheck.reason || "URL was blocked by security policy.",
    };
  }

  try {
    const res = await fetch(rawUrl, {
      signal: AbortSignal.timeout(8000),
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/122.0.0.0 Safari/537.36 LinkMind/1.0",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-US,en;q=0.9",
      },
      redirect: "follow",
    });

    if (!res.ok) {
      return {
        title: rawUrl,
        textContent: "",
        isAccessible: false,
        errorMessage: `Website returned HTTP status ${res.status} (${res.statusText})`,
      };
    }

    const contentType = res.headers.get("content-type") || "";
    if (!contentType.includes("html") && !contentType.includes("text")) {
      return {
        title: rawUrl,
        textContent: `Content-Type: ${contentType}`,
        isAccessible: true,
        excerpt: `Non-HTML resource of type ${contentType}`,
      };
    }

    const html = await res.text();
    const dom = new JSDOM(html, { url: rawUrl });
    const document = dom.window.document;

    // Extract meta title & description as fallbacks
    const metaTitle =
      document.querySelector("meta[property='og:title']")?.getAttribute("content") ||
      document.querySelector("meta[name='twitter:title']")?.getAttribute("content") ||
      document.title ||
      "";

    const metaDescription =
      document.querySelector("meta[property='og:description']")?.getAttribute("content") ||
      document.querySelector("meta[name='description']")?.getAttribute("content") ||
      "";

    const siteName =
      document.querySelector("meta[property='og:site_name']")?.getAttribute("content") ||
      document.querySelector("meta[name='application-name']")?.getAttribute("content") ||
      dom.window.location.hostname;

    // Run Mozilla Readability
    let readerTitle = "";
    let readerExcerpt = "";
    let readerText = "";
    let readerByline = "";

    try {
      const reader = new Readability(document);
      const article = reader.parse();
      if (article) {
        readerTitle = article.title || "";
        readerExcerpt = article.excerpt || "";
        readerText = article.textContent || "";
        readerByline = article.byline || "";
      }
    } catch {
      // Ignore reader parse failure and use meta tags
    }

    const finalTitle = readerTitle || metaTitle || rawUrl;
    const finalExcerpt = readerExcerpt || metaDescription;
    const cleanContent = (readerText || metaDescription || "").replace(/\s+/g, " ").trim();

    return {
      title: finalTitle,
      byline: readerByline,
      siteName,
      excerpt: finalExcerpt,
      textContent: cleanContent.slice(0, 5000), // Cap at 5000 chars for AI context
      isAccessible: true,
    };
  } catch (err: any) {
    console.warn(`[Article Extractor] Failed to extract ${rawUrl}: ${err.message}`);
    return {
      title: rawUrl,
      textContent: "",
      isAccessible: false,
      errorMessage: `Could not retrieve content: ${err.message}`,
    };
  }
}
