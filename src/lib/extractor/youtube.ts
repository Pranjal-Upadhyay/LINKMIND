import { URL } from "url";

export interface ExtractedYouTubeData {
  videoId: string;
  title: string;
  channelTitle: string;
  channelUrl?: string;
  thumbnailUrl?: string;
  description: string;
  isYouTube: boolean;
}

export function parseYouTubeVideoId(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();

    if (host === "youtu.be") {
      return parsed.pathname.slice(1).split("?")[0] || null;
    }

    if (host.includes("youtube.com")) {
      if (parsed.pathname === "/watch") {
        return parsed.searchParams.get("v");
      }
      if (parsed.pathname.startsWith("/embed/")) {
        return parsed.pathname.split("/")[2] || null;
      }
      if (parsed.pathname.startsWith("/shorts/")) {
        return parsed.pathname.split("/")[2] || null;
      }
    }

    return null;
  } catch {
    return null;
  }
}

export async function extractYouTubeVideo(rawUrl: string): Promise<ExtractedYouTubeData | null> {
  const videoId = parseYouTubeVideoId(rawUrl);
  if (!videoId) return null;

  try {
    const oembedUrl = `https://www.youtube.com/oembed?url=${encodeURIComponent(
      `https://www.youtube.com/watch?v=${videoId}`
    )}&format=json`;

    const res = await fetch(oembedUrl, {
      signal: AbortSignal.timeout(6000),
      headers: { "User-Agent": "LinkMind/1.0" },
    });

    if (res.ok) {
      const data: any = await res.json();
      return {
        videoId,
        title: data.title || "YouTube Video",
        channelTitle: data.author_name || "YouTube Creator",
        channelUrl: data.author_url,
        thumbnailUrl: data.thumbnail_url,
        description: `YouTube video by ${data.author_name || "Unknown channel"}: ${data.title || videoId}`,
        isYouTube: true,
      };
    }
  } catch (err: any) {
    console.warn(`[YouTube Extractor] oEmbed failed for ${videoId}: ${err.message}`);
  }

  return {
    videoId,
    title: `YouTube Video (${videoId})`,
    channelTitle: "YouTube Creator",
    description: `YouTube video link: https://www.youtube.com/watch?v=${videoId}`,
    isYouTube: true,
  };
}
