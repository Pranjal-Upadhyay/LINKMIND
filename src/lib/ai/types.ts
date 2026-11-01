import { z } from "zod";

export const ContentTypeEnum = z.enum([
  "Tutorial",
  "GitHub Repository",
  "Article",
  "Documentation",
  "Tool",
  "Video",
  "Social Media Post",
  "Research Paper",
  "Other",
]);

export const RelevanceEnum = z.enum(["High", "Medium", "Low"]);

export const AIClassificationSchema = z.object({
  title: z.string().min(1).default("Untitled Resource"),
  contentType: ContentTypeEnum.default("Other"),
  topic: z.string().min(1).default("General"),
  subtopic: z.string().default(""),
  summary: z.string().min(1).default(""),
  relevance: RelevanceEnum.default("Medium"),
  confidence: z.number().min(0).max(1).default(0.8),
  reasoning: z.string().default(""),
  suggestNewTopic: z.boolean().default(false),
  relatedProjects: z.array(z.string()).default([]),
  tags: z.array(z.string()).default([]),
});

export type AIClassificationResult = z.infer<typeof AIClassificationSchema>;

export interface ClassificationContext {
  url: string;
  source: string;
  title: string;
  description: string;
  bodySnippet: string;
  metadata: Record<string, any>;
  existingTopics: string[];
  userNotes?: string;
}

export interface AIProvider {
  name: string;
  classify(context: ClassificationContext): Promise<AIClassificationResult>;
}
