import {
  AIClassificationResult,
  AIProvider,
  ClassificationContext,
  ContentTypeEnum,
  RelevanceEnum,
} from "./types";

/**
 * Normalizes topic names to prevent near-duplicates like "AI Agent" vs "AI Agents"
 */
export function canonicalizeTopicName(topic: string, existingTopics: string[]): string {
  const clean = topic.trim();
  if (!clean) return "General";

  // Check case-insensitive match
  const lower = clean.toLowerCase();
  for (const existing of existingTopics) {
    if (existing.toLowerCase() === lower) {
      return existing;
    }
  }

  // Singular/plural stemming match (e.g. "AI Agents" vs "AI Agent")
  const singular = lower.endsWith("s") ? lower.slice(0, -1) : lower;
  for (const existing of existingTopics) {
    const existingSingular = existing.toLowerCase().endsWith("s")
      ? existing.toLowerCase().slice(0, -1)
      : existing.toLowerCase();
    if (singular === existingSingular) {
      return existing;
    }
  }

  // Standardize capitalization (Title Case)
  return clean
    .split(/\s+/)
    .map((word) => word.charAt(0).toUpperCase() + word.slice(1).toLowerCase())
    .join(" ");
}

/**
 * Extracts a high-quality, substantive summary from description and body text,
 * preventing one-line slogans from becoming the summary.
 */
function extractSubstantiveSummary(
  title: string,
  desc: string,
  body: string,
  topic: string,
  contentType: string
): string {
  const cleanDesc = (desc || "").trim();

  // If description is rich (>= 65 chars) and not a short tagline, use it
  if (
    cleanDesc.length >= 65 &&
    !cleanDesc.toLowerCase().startsWith("it's simpler") &&
    !cleanDesc.toLowerCase().startsWith("just another")
  ) {
    return cleanDesc.slice(0, 350);
  }

  // Look for explanatory sentences in the body
  if (body) {
    const sentences = body
      .split(/(?<=[.?!])\s+/)
      .map((s) => s.trim())
      .filter(
        (s) =>
          s.length > 40 &&
          s.length < 250 &&
          !s.includes("Cookie") &&
          !s.includes("Sign in") &&
          !s.includes("min read")
      );

    // Look for definitional or explanatory sentences
    const substantive = sentences.find((s) =>
      /removes|allows|provides|explains|discusses|enables|weights|architecture|framework|tutorial|technique|model/i.test(
        s
      )
    );

    if (substantive) {
      return substantive.length > 80
        ? substantive
        : `${title}: ${substantive}`;
    }

    if (sentences.length > 0) {
      return `${title}: ${sentences.slice(0, 2).join(" ")}`.slice(0, 320);
    }
  }

  return cleanDesc.length > 10
    ? `${title} — ${cleanDesc}`
    : `In-depth ${contentType.toLowerCase()} examining core principles and technical implementation in ${topic}.`;
}

export class HeuristicAIProvider implements AIProvider {
  name = "Heuristic AI Classifier (Rule-based Fallback)";

  async classify(context: ClassificationContext): Promise<AIClassificationResult> {
    const fullText = `${context.title} ${context.description} ${context.bodySnippet} ${context.userNotes || ""}`.toLowerCase();

    // Determine Content Type
    let contentType: typeof ContentTypeEnum._type = "Other";
    if (context.source === "GitHub" || context.url.includes("github.com")) {
      contentType = "GitHub Repository";
    } else if (context.source === "YouTube" || context.url.includes("youtube.com") || context.url.includes("youtu.be")) {
      contentType = "Video";
    } else if (context.source === "X / Twitter" || context.url.includes("twitter.com") || context.url.includes("x.com")) {
      contentType = "Social Media Post";
    } else if (fullText.includes("tutorial") || fullText.includes("how to") || fullText.includes("guide")) {
      contentType = "Tutorial";
    } else if (fullText.includes("documentation") || fullText.includes("docs") || context.url.includes("/docs")) {
      contentType = "Documentation";
    } else if (fullText.includes("paper") || fullText.includes("arxiv") || fullText.includes("abstract")) {
      contentType = "Research Paper";
    } else if (fullText.includes("tool") || fullText.includes("cli") || fullText.includes("framework")) {
      contentType = "Tool";
    } else {
      contentType = "Article";
    }

    // Determine Topic with robust word boundaries
    let rawTopic = "Software Engineering";
    let subtopic = "";
    let confidence = 0.84;
    let reasoning = "Heuristic rule matching on content keywords and domain metadata.";

    const hasWord = (word: string) => new RegExp(`\\b${word}\\b`, "i").test(fullText);

    // AI & Machine Learning & LLM Safety (Highest priority for AI/model content)
    if (
      fullText.includes("abliteration") ||
      fullText.includes("refusal") ||
      fullText.includes("ai model") ||
      fullText.includes("language model") ||
      fullText.includes("hugging face") ||
      fullText.includes("deepseek") ||
      fullText.includes("qwen") ||
      fullText.includes("fine-tuning") ||
      fullText.includes("neural network") ||
      fullText.includes("agent") ||
      fullText.includes("autonomous") ||
      fullText.includes("multi-agent") ||
      fullText.includes("prompt injection") ||
      hasWord("llm") ||
      hasWord("llms")
    ) {
      rawTopic = context.existingTopics.includes("AI Agents")
        ? "AI Agents"
        : "AI & Machine Learning";
      subtopic =
        fullText.includes("abliteration") || fullText.includes("refusal")
          ? "Model Abliteration & AI Safety"
          : "Language Models & Reasoning";
      confidence = 0.92;
      reasoning = "Identified artificial intelligence, large language model, or refusal/abliteration concepts.";
    } else if (
      fullText.includes("spring boot") ||
      fullText.includes("spring framework") ||
      (hasWord("spring") && hasWord("java")) ||
      (hasWord("java") && !hasWord("javascript"))
    ) {
      rawTopic = "Spring Boot";
      subtopic = "Java Backend";
      confidence = 0.89;
    } else if (
      fullText.includes("next.js") ||
      (hasWord("react") && !fullText.includes("reaction")) ||
      fullText.includes("frontend") ||
      hasWord("vue") ||
      hasWord("svelte")
    ) {
      rawTopic = "Frontend & React";
      subtopic = "Modern Web UI";
      confidence = 0.88;
    } else if (
      fullText.includes("microservice") ||
      fullText.includes("distributed system") ||
      fullText.includes("cloud native")
    ) {
      rawTopic = "System Architecture";
      subtopic = "Microservices & Distributed Design";
      confidence = 0.86;
    } else if (
      fullText.includes("database") ||
      fullText.includes("postgres") ||
      hasWord("sql") ||
      fullText.includes("notion")
    ) {
      rawTopic = "Databases & Storage";
      subtopic = "Data Infrastructure";
      confidence = 0.85;
    } else if (
      fullText.includes("security") ||
      fullText.includes("vulnerability") ||
      fullText.includes("cve") ||
      fullText.includes("cybersecurity")
    ) {
      rawTopic = "Cybersecurity";
      subtopic = "Application Security";
      confidence = 0.85;
    } else if (
      context.metadata?.topics &&
      Array.isArray(context.metadata.topics) &&
      context.metadata.topics.length > 0
    ) {
      // Use GitHub topic tags
      rawTopic = canonicalizeTopicName(context.metadata.topics[0], context.existingTopics);
      subtopic = context.metadata.topics.slice(1, 3).join(", ");
      confidence = 0.83;
    }

    // Match with existing topics if close
    const finalTopic = canonicalizeTopicName(rawTopic, context.existingTopics);
    const isNew = !context.existingTopics.some(
      (t) => t.toLowerCase() === finalTopic.toLowerCase()
    );

    // Relevance calculation
    let relevance: typeof RelevanceEnum._type = "Medium";
    const stars = context.metadata?.stars || 0;
    if (
      stars > 500 ||
      fullText.includes("production") ||
      fullText.includes("architecture") ||
      fullText.includes("cybersecurity") ||
      fullText.includes("frontier")
    ) {
      relevance = "High";
    } else if (fullText.includes("beginner") || fullText.includes("deprecated")) {
      relevance = "Low";
    }

    // High quality summary synthesis
    const titleClean = context.title.replace(/[\n\r]+/g, " ").trim();
    let summary = extractSubstantiveSummary(
      titleClean,
      context.description,
      context.bodySnippet,
      finalTopic,
      contentType
    );

    if (context.userNotes) {
      summary += ` (Context: ${context.userNotes})`;
    }

    return {
      title: titleClean || context.url,
      contentType,
      topic: finalTopic,
      subtopic,
      summary,
      relevance,
      confidence,
      reasoning,
      suggestNewTopic: isNew,
      relatedProjects: [],
      tags: context.metadata?.topics || [finalTopic],
    };
  }
}
