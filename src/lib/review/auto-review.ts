import { classifyContent } from "../ai";
import { extractContent } from "../extractor";
import { isSafeExternalUrl } from "../extractor/security";
import { parseTwitterUrl, twitterOembedUrl } from "../extractor/twitter";
import { findRecordsByUrl, updateNotionRecord } from "../notion/service";
import { NotionLinkRecord } from "../notion/types";
import { decideReview, isPlaceholderUrl } from "./rules";

export interface AutoReviewResult {
  id: string;
  name: string;
  url: string;
  action: "keep" | "archive" | "hold";
  topic: string;
  relevance: string;
  reason: string;
}

// These answer 404 for private pages, so a 404 does not prove the link is dead
const HIDES_PRIVATE_PAGES = /(^|\.)(github\.com|google\.com|linkedin\.com|notion\.site|notion\.so)$/;

/** True only when the site clearly says the page is gone. Errors and login walls are not proof. */
export async function isGone(url: string): Promise<boolean> {
  if (!isSafeExternalUrl(url).safe) return false;
  const tweet = parseTwitterUrl(url);
  if (tweet && !tweet.tweetId) return false;
  if (!tweet && HIDES_PRIVATE_PAGES.test(new URL(url).hostname)) return false;

  try {
    const res = await fetch(
      tweet ? twitterOembedUrl(url) : url,
      { signal: AbortSignal.timeout(8000), headers: { "User-Agent": "LinkMind/1.0" } }
    );
    await res.body?.cancel();
    return res.status === 404 || res.status === 410;
  } catch (err: any) {
    return err?.cause?.code === "ENOTFOUND"; // the domain no longer exists
  }
}

const withNote = (summary: string | undefined, note: string) =>
  [summary?.trim(), `(Archived automatically: ${note})`].filter(Boolean).join(" ");

/** Settle one queued link and save the outcome. Never deletes anything. */
export async function autoReviewRecord(
  record: NotionLinkRecord,
  existingTopics: string[]
): Promise<AutoReviewResult> {
  const result = (
    action: AutoReviewResult["action"],
    reason: string,
    extra: Partial<AutoReviewResult> = {}
  ): AutoReviewResult => ({
    id: record.id,
    name: record.name,
    url: record.url,
    topic: record.topic,
    relevance: record.relevance,
    action,
    reason,
    ...extra,
  });

  const archive = async (note: string) => {
    await updateNotionRecord(record.id, {
      status: "Archived",
      relevance: "Low",
      summary: withNote(record.summary, note),
    });
    return result("archive", note, { relevance: "Low" });
  };

  if (!record.url || isPlaceholderUrl(record.url)) {
    return archive("This is a placeholder address, not a real link.");
  }

  // Keep one copy: a reviewed one if there is one, otherwise the first by id
  const better = (await findRecordsByUrl(record.url)).find(
    (other) =>
      other.id !== record.id &&
      other.status !== "Archived" &&
      (other.status !== "Review Required" || other.id < record.id)
  );
  if (better) return archive(`Already saved as "${better.name}".`);

  const extracted = await extractContent(record.url);
  const gone = !extracted.isAccessible && (await isGone(record.url));
  if (gone) return archive("The link no longer works.");

  const ai = await classifyContent({
    url: record.url,
    source: record.source,
    title: extracted.title,
    description: extracted.description,
    bodySnippet: extracted.bodySnippet,
    metadata: extracted.metadata,
    existingTopics,
    userNotes: extracted.isAccessible
      ? undefined
      : "The page could not be read. Say so in the summary and do not guess its content.",
  });

  const decision = decideReview({
    accessible: extracted.isAccessible,
    gone,
    usedAI: ai.usedAI,
    confidence: ai.confidence,
    relevance: ai.relevance,
  });
  if (decision.action === "hold") return result("hold", decision.reason);

  // A bulk review must not grow the list of topics, so only reuse existing ones
  const topic = ai.suggestNewTopic
    ? record.topic !== "Uncategorized" ? record.topic : "General"
    : ai.topic;

  await updateNotionRecord(record.id, {
    name: ai.title,
    contentType: ai.contentType,
    topic,
    subtopic: ai.subtopic,
    summary: ai.summary,
    relevance: decision.relevance,
    aiConfidence: ai.confidence,
    status: "New",
  });
  return result("keep", decision.reason, {
    name: ai.title,
    topic,
    relevance: decision.relevance,
  });
}
