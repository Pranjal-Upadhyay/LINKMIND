import { URL } from "url";

export interface ExtractedTwitterData {
  tweetId?: string;
  handle?: string;
  text?: string;
  authorName?: string;
  isAccessible: boolean;
  notes?: string;
  isTwitter: boolean;
}

export function parseTwitterUrl(rawUrl: string): { handle?: string; tweetId?: string } | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    if (!host.includes("twitter.com") && !host.includes("x.com")) {
      return null;
    }

    const segments = parsed.pathname.split("/").filter(Boolean);
    if (segments.length >= 3 && (segments[1] === "status" || segments[1] === "statuses")) {
      return {
        handle: segments[0],
        tweetId: segments[2].split("?")[0],
      };
    }
    if (segments.length >= 1) {
      return { handle: segments[0] };
    }
    return { handle: "unknown" };
  } catch {
    return null;
  }
}

/**
 * Address of X's public lookup for a post. X answers 404 for addresses that end in
 * /video/1 or /photo/1, so ask by post id instead of passing on the shared address.
 */
export function twitterOembedUrl(rawUrl: string): string {
  const tweetId = parseTwitterUrl(rawUrl)?.tweetId;
  const post = tweetId ? `https://twitter.com/i/status/${tweetId}` : rawUrl;
  return `https://publish.twitter.com/oembed?url=${encodeURIComponent(post)}`;
}

export async function extractTwitterPost(rawUrl: string): Promise<ExtractedTwitterData | null> {
  const parsed = parseTwitterUrl(rawUrl);
  if (!parsed) return null;

  try {
    const res = await fetch(twitterOembedUrl(rawUrl), {
      signal: AbortSignal.timeout(5000),
      headers: { "User-Agent": "LinkMind/1.0" },
    });

    if (res.ok) {
      const data: any = await res.json();
      // Strip HTML tags from oEmbed HTML block to get clean text
      const cleanText = data.html
        ? data.html.replace(/<[^>]*>?/gm, " ").replace(/\s+/g, " ").trim()
        : "";

      return {
        tweetId: parsed.tweetId,
        handle: parsed.handle,
        text: cleanText,
        authorName: data.author_name,
        isAccessible: true,
        notes: `Post by @${parsed.handle || "user"} on X/Twitter`,
        isTwitter: true,
      };
    }
  } catch (err: any) {
    console.warn(`[Twitter Extractor] oEmbed request failed: ${err.message}`);
  }

  // Graceful fallback for inaccessible / protected X post
  return {
    tweetId: parsed.tweetId,
    handle: parsed.handle,
    isAccessible: false,
    notes:
      "X/Twitter post is inaccessible or requires authentication. Retained original URL for manual context/review.",
    isTwitter: true,
  };
}
