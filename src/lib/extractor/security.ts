import { URL } from "url";

// Tracking parameters to strip strictly for duplicate detection comparison
const TRACKING_PARAMS = new Set([
  "utm_source",
  "utm_medium",
  "utm_campaign",
  "utm_term",
  "utm_content",
  "fbclid",
  "gclid",
  "msclkid",
  "ref",
  "ref_src",
  "ref_url",
  "si",
  "feature",
  "mc_eid",
  "igshid",
]);

/**
 * Normalizes a URL solely for duplicate matching comparison.
 * The original URL is never mutated.
 */
export function normalizeUrlForComparison(rawUrl: string): string {
  try {
    const trimmed = rawUrl.trim();
    if (!trimmed) return "";

    const parsed = new URL(trimmed.startsWith("http") ? trimmed : `https://${trimmed}`);

    // Standardize hostname
    parsed.hostname = parsed.hostname.toLowerCase().replace(/^www\./, "");

    // Remove port if standard
    if (
      (parsed.protocol === "http:" && parsed.port === "80") ||
      (parsed.protocol === "https:" && parsed.port === "443")
    ) {
      parsed.port = "";
    }

    // Strip tracking parameters
    const keysToDelete: string[] = [];
    parsed.searchParams.forEach((_, key) => {
      const lower = key.toLowerCase();
      if (TRACKING_PARAMS.has(lower) || lower.startsWith("utm_")) {
        keysToDelete.push(key);
      }
    });
    keysToDelete.forEach((key) => parsed.searchParams.delete(key));

    // Sort query params for consistent hashing
    parsed.searchParams.sort();

    // The same post, video or repository can be shared under many addresses
    const host = parsed.hostname.replace(/^(mobile|m)\./, "");
    if (host === "x.com" || host === "twitter.com") {
      const tweet = parsed.pathname.match(/\/status(?:es)?\/(\d+)/);
      if (tweet) return `https://x.com/status/${tweet[1]}`;
    }
    if (host === "youtu.be" || host === "youtube.com") {
      const video =
        host === "youtu.be"
          ? parsed.pathname.split("/")[1]
          : parsed.searchParams.get("v") ||
            parsed.pathname.match(/^\/(?:shorts|live|embed)\/([^/]+)/)?.[1];
      if (video) return `https://youtube.com/watch?v=${video}`;
    }
    if (host === "github.com") {
      parsed.pathname = parsed.pathname.toLowerCase().replace(/\.git\/?$/, "");
    }

    // Remove trailing slash from pathname if length > 1
    let pathname = parsed.pathname;
    if (pathname.length > 1 && pathname.endsWith("/")) {
      pathname = pathname.slice(0, -1);
    }
    parsed.pathname = pathname;

    // Discard hash fragment for duplicate detection
    parsed.hash = "";

    return parsed.toString();
  } catch {
    return rawUrl.trim().toLowerCase();
  }
}

/**
 * Text that every address of the same resource contains, used to narrow a Notion search
 * before comparing normalized URLs.
 */
export function duplicateSearchTerms(rawUrl: string): string[] {
  try {
    const parsed = new URL(normalizeUrlForComparison(rawUrl));
    const tweet = parsed.pathname.match(/^\/status\/(\d+)$/);
    if (parsed.hostname === "x.com" && tweet) return [tweet[1]];
    const video = parsed.searchParams.get("v");
    if (parsed.hostname === "youtube.com" && video) return [video];
    return parsed.pathname.length > 1
      ? [parsed.hostname, parsed.pathname]
      : [parsed.hostname];
  } catch {
    return [rawUrl.trim()];
  }
}

/**
 * Validates whether a URL is a syntactically valid HTTP/HTTPS URL.
 */
export function isValidUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl.trim());
    return parsed.protocol === "http:" || parsed.protocol === "https:";
  } catch {
    return false;
  }
}

/**
 * SSRF Protection: Checks whether a hostname or IP targets private / internal network.
 */
export function isSafeExternalUrl(targetUrl: string): { safe: boolean; reason?: string } {
  try {
    const parsed = new URL(targetUrl.trim());

    if (parsed.protocol !== "http:" && parsed.protocol !== "https:") {
      return { safe: false, reason: "Only HTTP and HTTPS protocols are permitted." };
    }

    const host = parsed.hostname.toLowerCase();

    // Check loopback / localhost
    if (
      host === "localhost" ||
      host === "127.0.0.1" ||
      host === "::1" ||
      host === "0.0.0.0" ||
      host.endsWith(".local") ||
      host.endsWith(".internal")
    ) {
      return { safe: false, reason: "Local addresses and private hosts are forbidden." };
    }

    // Check Cloud metadata services
    if (host === "169.254.169.254" || host === "metadata.google.internal") {
      return { safe: false, reason: "Cloud metadata service endpoints are blocked." };
    }

    // Check IPv4 private ranges (RFC 1918 & carrier grade NAT)
    const ipv4Regex = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/;
    const ipMatch = host.match(ipv4Regex);
    if (ipMatch) {
      const [_, oct1, oct2] = ipMatch.map(Number);
      if (
        oct1 === 10 || // 10.0.0.0/8
        oct1 === 127 || // 127.0.0.0/8
        (oct1 === 172 && oct2 >= 16 && oct2 <= 31) || // 172.16.0.0/12
        (oct1 === 192 && oct2 === 168) || // 192.168.0.0/16
        (oct1 === 169 && oct2 === 254) || // 169.254.0.0/16
        (oct1 === 100 && oct2 >= 64 && oct2 <= 127) // 100.64.0.0/10 CGNAT
      ) {
        return { safe: false, reason: "Private and loopback IP addresses are forbidden." };
      }
    }

    return { safe: true };
  } catch (err: any) {
    return { safe: false, reason: `Malformed URL: ${err.message}` };
  }
}
