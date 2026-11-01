import { isValidUrl, isSafeExternalUrl } from "./security";
import { extractGitHubRepo, parseGitHubRepoUrl } from "./github";
import { extractYouTubeVideo, parseYouTubeVideoId } from "./youtube";
import { extractTwitterPost, parseTwitterUrl } from "./twitter";
import { extractArticle } from "./article";
import { Source } from "../notion/types";

export interface UnifiedExtractedContent {
  url: string;
  source: Source;
  title: string;
  description: string;
  bodySnippet: string;
  authorOrChannel?: string;
  metadata: Record<string, any>;
  isAccessible: boolean;
  notes?: string;
}

/**
 * Sanitizes untrusted text to mitigate prompt injection attacks.
 */
export function sanitizeUntrustedText(text: string): string {
  if (!text) return "";
  // Strip control characters and sanitize attempts to break out of delimiters
  return text
    .replace(/\u0000/g, "")
    .replace(/```/g, "'''")
    .trim();
}

/**
 * Unified extractor for any submitted URL.
 */
export async function extractContent(
  rawUrl: string,
  userNotes?: string
): Promise<UnifiedExtractedContent> {
  const url = rawUrl.trim();

  if (!isValidUrl(url)) {
    return {
      url,
      source: "Other",
      title: url,
      description: "Invalid URL provided.",
      bodySnippet: "",
      metadata: {},
      isAccessible: false,
      notes: "The URL is invalid or malformed.",
    };
  }

  // 1. Check GitHub
  if (parseGitHubRepoUrl(url)) {
    const gh = await extractGitHubRepo(url);
    if (gh) {
      return {
        url,
        source: "GitHub",
        title: gh.title,
        description: gh.description,
        bodySnippet: sanitizeUntrustedText(gh.readmeSnippet || gh.description),
        authorOrChannel: gh.owner,
        metadata: {
          stars: gh.stars,
          language: gh.language,
          topics: gh.topics,
          repo: gh.repo,
          owner: gh.owner,
          userNotes,
        },
        isAccessible: true,
      };
    }
  }

  // 2. Check YouTube
  if (parseYouTubeVideoId(url)) {
    const yt = await extractYouTubeVideo(url);
    if (yt) {
      return {
        url,
        source: "YouTube",
        title: yt.title,
        description: yt.description,
        bodySnippet: sanitizeUntrustedText(yt.description),
        authorOrChannel: yt.channelTitle,
        metadata: {
          videoId: yt.videoId,
          channelUrl: yt.channelUrl,
          thumbnailUrl: yt.thumbnailUrl,
          userNotes,
        },
        isAccessible: true,
      };
    }
  }

  // 3. Check X / Twitter
  if (parseTwitterUrl(url)) {
    const tw = await extractTwitterPost(url);
    if (tw) {
      return {
        url,
        source: "X / Twitter",
        title: tw.authorName ? `Post by ${tw.authorName} on X` : `X Post (@${tw.handle || "user"})`,
        description: tw.text || tw.notes || "X / Twitter post",
        bodySnippet: sanitizeUntrustedText(tw.text || ""),
        authorOrChannel: tw.handle,
        metadata: {
          tweetId: tw.tweetId,
          handle: tw.handle,
          userNotes,
        },
        isAccessible: tw.isAccessible,
        notes: tw.notes,
      };
    }
  }

  // 4. General Article / Documentation / Tutorial
  const article = await extractArticle(url);
  return {
    url,
    source: "Website",
    title: article.title || url,
    description: article.excerpt || "",
    bodySnippet: sanitizeUntrustedText(article.textContent || article.excerpt || ""),
    authorOrChannel: article.byline || article.siteName,
    metadata: {
      siteName: article.siteName,
      userNotes,
    },
    isAccessible: article.isAccessible,
    notes: article.errorMessage,
  };
}
