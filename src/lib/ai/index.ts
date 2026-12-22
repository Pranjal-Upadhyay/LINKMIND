import { AIClassificationResult, AIProvider, ClassificationContext } from "./types";
import { GroqAIProvider } from "./groq";
import { HeuristicAIProvider } from "./fallback";

export function getAIProvider(): AIProvider {
  const groqApiKey = process.env.GROQ_API_KEY?.trim();

  if (groqApiKey) {
    return new GroqAIProvider(groqApiKey);
  }

  return new HeuristicAIProvider();
}

/**
 * Classifies a resource using the primary AI provider (Groq) with automated fallback.
 */
export async function classifyContent(
  context: ClassificationContext
): Promise<AIClassificationResult & { providerUsed: string; usedAI: boolean }> {
  const groqApiKey = process.env.GROQ_API_KEY?.trim();

  if (groqApiKey) {
    try {
      const groqProvider = new GroqAIProvider(groqApiKey);
      const result = await groqProvider.classify(context);
      return { ...result, providerUsed: "Groq LLM", usedAI: true };
    } catch (err: any) {
      console.warn(
        `[AI Classification] Groq provider failed (${err.message}). Falling back to heuristic engine.`
      );
    }
  }

  const fallback = new HeuristicAIProvider();
  const result = await fallback.classify(context);
  return { ...result, providerUsed: "Heuristic Engine (Groq Key Unset/Unavailable)", usedAI: false };
}
