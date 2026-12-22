import { Relevance } from "../notion/types";

export interface ReviewFacts {
  accessible: boolean; // the page or post could be read
  gone: boolean; // the site says it no longer exists
  usedAI: boolean; // false when only the keyword fallback ran
  confidence: number;
  relevance: Relevance;
}

export interface ReviewDecision {
  action: "keep" | "archive" | "hold";
  relevance: Relevance;
  reason: string;
}

const PLACEHOLDER_HOST =
  /^(localhost|127\.|10\.|192\.168\.|0\.0\.0\.0|your-|example\.(com|org|net)$)/i;

/** Addresses copied out of setup instructions, such as https://your-domain.com */
export function isPlaceholderUrl(url: string): boolean {
  try {
    return PLACEHOLDER_HOST.test(new URL(url).hostname);
  } catch {
    return true;
  }
}

const atMost = (relevance: Relevance, limit: Relevance): Relevance => {
  const order: Relevance[] = ["Low", "Medium", "High"];
  return order.indexOf(relevance) > order.indexOf(limit) ? limit : relevance;
};

/** Settle a link without a person, or hold it when there is nothing sound to go on. */
export function decideReview(facts: ReviewFacts): ReviewDecision {
  if (facts.gone) {
    return { action: "archive", relevance: "Low", reason: "The link no longer works." };
  }
  if (!facts.usedAI) {
    return {
      action: "hold",
      relevance: facts.relevance,
      reason: "The AI was unavailable, so this link has not been judged yet.",
    };
  }
  if (!facts.accessible) {
    return {
      action: "keep",
      relevance: atMost(facts.relevance, "Medium"),
      reason: "The page could not be read, so it is filed by its address only.",
    };
  }
  if (facts.confidence < 0.5) {
    return {
      action: "keep",
      relevance: atMost(facts.relevance, "Medium"),
      reason: "Filed with a best guess at the topic.",
    };
  }
  return { action: "keep", relevance: facts.relevance, reason: "Read and classified." };
}
