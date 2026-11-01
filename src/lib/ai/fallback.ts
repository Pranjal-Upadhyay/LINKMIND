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
    let confidence = 0.82;
    let reasoning = "Heuristic rule matching on content keywords and domain metadata.";

    const hasWord = (word: string) => new RegExp(`\\b${word}\\b`, "i").test(fullText);

    if (fullText.includes("agent") || fullText.includes("autonomous") || fullText.includes("multi-agent")) {
      rawTopic = "AI Agents";
      subtopic = "Agent Frameworks & Automation";
      confidence = 0.88;
    } else if (
      fullText.includes("next.js") ||
      fullText.includes("react") ||
      fullText.includes("frontend") ||
      hasWord("vue") ||
      hasWord("svelte")
    ) {
      rawTopic = "Frontend & React";
      subtopic = "Modern Web UI";
      confidence = 0.88;
    } else if (
      fullText.includes("spring boot") ||
      fullText.includes("spring framework") ||
      hasWord("spring") ||
      (hasWord("java") && !hasWord("javascript"))
    ) {
      rawTopic = "Spring Boot";
      subtopic = "Java Backend";
      confidence = 0.89;
    } else if (
      fullText.includes("microservice") ||
      fullText.includes("distributed system") ||
      fullText.includes("cloud native")
    ) {
      rawTopic = "System Architecture";
      subtopic = "Microservices & Distributed Design";
      confidence = 0.86;
    } else if (
      fullText.includes("llm") ||
      fullText.includes("groq") ||
      fullText.includes("openai") ||
      fullText.includes("machine learning") ||
      fullText.includes("deep learning")
    ) {
      rawTopic = "Machine Learning & LLMs";
      subtopic = "Language Models";
      confidence = 0.87;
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
      fullText.includes("cve")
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
    if (stars > 500 || fullText.includes("production") || fullText.includes("architecture")) {
      relevance = "High";
    } else if (fullText.includes("beginner") || fullText.includes("deprecated")) {
      relevance = "Low";
    }

    // Summary synthesis
    const titleClean = context.title.replace(/[\n\r]+/g, " ").trim();
    let summary = context.description
      ? context.description.slice(0, 300)
      : `Useful ${contentType.toLowerCase()} on ${finalTopic}: ${titleClean}`;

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
