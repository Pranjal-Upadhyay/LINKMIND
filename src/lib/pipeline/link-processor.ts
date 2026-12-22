import { isValidUrl } from "../extractor/security";
import { extractContent, UnifiedExtractedContent } from "../extractor";
import { classifyContent } from "../ai";
import { AIClassificationResult } from "../ai/types";
import {
  addTopicOption,
  createNotionRecord,
  findDuplicateUrl,
  getExistingTopicOptions,
} from "../notion/service";
import { NotionLinkRecord, Source, Status } from "../notion/types";
import { decideReview } from "../review/rules";
import { createJob, updateJob, JobStatus } from "../storage/inbox-store";

export interface PipelineProgressCallback {
  (step: number, description: string, data?: any): void;
}

export interface ProcessLinkOptions {
  url: string;
  userNotes?: string;
  sourceOverride?: Source;
  jobId?: string;
  skipNotionInsert?: boolean; // For dry-run preview or manual review mode
  onProgress?: PipelineProgressCallback;
}

export interface ProcessLinkResult {
  jobId: string;
  url: string;
  extracted: UnifiedExtractedContent;
  classification: AIClassificationResult;
  isDuplicate: boolean;
  existingRecord?: NotionLinkRecord;
  notionRecord?: NotionLinkRecord;
  status: JobStatus;
  needsReview: boolean;
  reviewReason?: string;
  error?: string;
}

export async function processLinkPipeline(
  options: ProcessLinkOptions
): Promise<ProcessLinkResult> {
  const { url, userNotes, sourceOverride, onProgress } = options;

  // Initialize or fetch tracking job
  const job = options.jobId
    ? { id: options.jobId }
    : createJob(url, userNotes, sourceOverride || "Website");

  const notify = (step: number, desc: string, data?: any) => {
    updateJob(job.id, { progressStep: `Step ${step}/10: ${desc}` });
    if (onProgress) {
      onProgress(step, desc, data);
    }
  };

  updateJob(job.id, { status: "Processing" });

  try {
    // Step 1: Validate URL
    notify(1, "Validating URL syntax and security");
    if (!isValidUrl(url)) {
      const err = "Invalid or unparseable URL provided.";
      updateJob(job.id, { status: "Failed", error: err });
      throw new Error(err);
    }

    // Step 2 & 3: Identify platform and retrieve available metadata & content
    notify(2, "Identifying platform & extracting metadata");
    const extracted = await extractContent(url, userNotes);
    const resolvedSource = sourceOverride || extracted.source;

    notify(3, `Extracted content from ${resolvedSource}`, {
      title: extracted.title,
      isAccessible: extracted.isAccessible,
    });

    // Step 4 & 5: Check existing Notion topics and send to AI for structured classification
    notify(4, "Fetching existing knowledge taxonomy from Notion");
    let existingTopics: string[] = [];
    try {
      existingTopics = await getExistingTopicOptions();
    } catch (e: any) {
      console.warn("[Pipeline] Could not fetch Notion topics, using local fallback:", e.message);
    }

    notify(5, "Running AI semantic classification and summarization");
    const classification = await classifyContent({
      url,
      source: resolvedSource,
      title: extracted.title,
      description: extracted.description,
      bodySnippet: extracted.bodySnippet,
      metadata: extracted.metadata,
      existingTopics,
      userNotes,
    });

    // Step 6 & 7: Decide whether to use existing topic or suggest new topic
    notify(6, "Evaluating topic taxonomy & avoiding duplicate categories");
    let finalTopic = classification.topic;
    let newTopicSuggested = classification.suggestNewTopic;

    if (newTopicSuggested) {
      notify(7, `Suggesting new topic category: "${finalTopic}"`);
      // Attempt to register the new topic in Notion
      await addTopicOption(finalTopic);
    } else {
      notify(7, `Mapped to existing topic: "${finalTopic}"`);
    }

    // Step 8: Calculate relevance and evaluate review conditions
    notify(8, "Calculating relevance and confidence scores");
    const decision = decideReview({
      accessible: extracted.isAccessible,
      gone: false, // someone just shared it, so keep it even if it does not open
      usedAI: classification.usedAI,
      confidence: classification.confidence,
      relevance: classification.relevance,
    });
    classification.relevance = decision.relevance;
    let needsReview = decision.action === "hold";
    let reviewReason = decision.reason;

    // Step 9: Detect duplicates
    notify(9, "Checking for existing duplicate links in Notion");
    const duplicateCheck = await findDuplicateUrl(url);

    if (duplicateCheck.isDuplicate) {
      notify(9, "Duplicate URL detected in database", {
        existingId: duplicateCheck.existingRecord?.id,
      });

      updateJob(job.id, {
        status: "Needs Review",
        result: {
          classification,
          isDuplicate: true,
          existingRecord: duplicateCheck.existingRecord,
        },
      });

      return {
        jobId: job.id,
        url,
        extracted,
        classification,
        isDuplicate: true,
        existingRecord: duplicateCheck.existingRecord,
        status: "Needs Review",
        needsReview: true,
        reviewReason: "Resource already exists in your Notion database.",
      };
    }

    if (duplicateCheck.checkFailed) {
      needsReview = true;
      reviewReason = "Notion could not be searched, so this may already be saved.";
    }

    // Step 10: Save to Notion (or stage if skipNotionInsert is set)
    if (options.skipNotionInsert) {
      notify(10, "Staged link without inserting (preview mode)");
      const finalStatus: JobStatus = needsReview ? "Needs Review" : "Completed";
      updateJob(job.id, {
        status: finalStatus,
        result: { classification, isDuplicate: false },
      });

      return {
        jobId: job.id,
        url,
        extracted,
        classification,
        isDuplicate: false,
        status: finalStatus,
        needsReview,
        reviewReason,
      };
    }

    notify(10, "Writing verified record to Notion database");
    const initialStatus: Status = needsReview ? "Review Required" : "New";

    const notionRecord = await createNotionRecord({
      name: classification.title,
      url,
      contentType: classification.contentType,
      topic: finalTopic,
      subtopic: classification.subtopic,
      summary: classification.summary,
      relevance: classification.relevance,
      aiConfidence: classification.confidence,
      status: initialStatus,
      source: resolvedSource,
      dateAdded: new Date().toISOString(),
    });

    const finalStatus: JobStatus = needsReview ? "Needs Review" : "Completed";

    updateJob(job.id, {
      status: finalStatus,
      completedAt: new Date().toISOString(),
      result: {
        classification,
        notionRecord,
        isDuplicate: false,
      },
    });

    return {
      jobId: job.id,
      url,
      extracted,
      classification,
      isDuplicate: false,
      notionRecord,
      status: finalStatus,
      needsReview,
      reviewReason,
    };
  } catch (error: any) {
    console.error(`[Pipeline] Failed processing URL ${url}:`, error.message);
    updateJob(job.id, {
      status: "Failed",
      error: error.message,
    });

    throw error;
  }
}
