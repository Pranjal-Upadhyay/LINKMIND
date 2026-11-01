import { getNotionClient, getNotionConfig, withNotionRetry } from "./client";
import {
  ContentType,
  CreateNotionRecordInput,
  NotionLinkRecord,
  NotionQueryParams,
  NotionTopicStats,
  Relevance,
  Source,
  Status,
  UpdateNotionRecordInput,
} from "./types";
import { normalizeUrlForComparison } from "../extractor/security";

/**
 * Splits text into 2000-character chunks to satisfy Notion rich_text limits.
 */
function createRichTextPayload(content?: string) {
  if (!content) return [];
  const maxLen = 1900;
  const chunks: Array<{ text: { content: string } }> = [];
  for (let i = 0; i < content.length; i += maxLen) {
    chunks.push({
      text: { content: content.slice(i, i + maxLen) },
    });
  }
  return chunks;
}

/**
 * Parses a raw Notion Page object into our strongly typed NotionLinkRecord.
 */
function mapPageToRecord(page: any): NotionLinkRecord {
  const props = page.properties;

  const name =
    props.Name?.title?.[0]?.plain_text ||
    props.Name?.title?.[0]?.text?.content ||
    "Untitled Link";

  const url = props.URL?.url || "";

  const contentType = (props["Content Type"]?.select?.name ||
    "Other") as ContentType;

  const topic = props.Topic?.select?.name || "Uncategorized";

  const subtopic =
    props.Subtopic?.rich_text?.map((t: any) => t.plain_text).join("") || "";

  const summary =
    props.Summary?.rich_text?.map((t: any) => t.plain_text).join("") || "";

  const relevance = (props.Relevance?.select?.name || "Medium") as Relevance;

  const aiConfidence =
    typeof props["AI Confidence"]?.number === "number"
      ? props["AI Confidence"].number
      : undefined;

  // Status is a select in this database
  const status = (props.Status?.select?.name ||
    props.Status?.status?.name ||
    "New") as Status;

  const source = (props.Source?.select?.name || "Website") as Source;

  const dateAdded =
    props["Date Added"]?.date?.start ||
    page.created_time ||
    new Date().toISOString();

  return {
    id: page.id,
    name,
    url,
    contentType,
    topic,
    subtopic,
    summary,
    relevance,
    aiConfidence,
    status,
    source,
    dateAdded,
    notionUrl: page.url,
  };
}

/**
 * Inspect the database schema and retrieve all current topic select options.
 */
export async function getExistingTopicOptions(): Promise<string[]> {
  const client = getNotionClient();
  const { databaseId } = getNotionConfig();

  const db: any = await withNotionRetry(() =>
    client.databases.retrieve({ database_id: databaseId })
  );

  const topicProp = db.properties?.Topic;
  if (topicProp && topicProp.type === "select" && topicProp.select?.options) {
    return topicProp.select.options.map((opt: any) => opt.name);
  }

  return [];
}

/**
 * Add a new topic option to the Notion Database schema.
 */
export async function addTopicOption(topicName: string): Promise<boolean> {
  const client = getNotionClient();
  const { databaseId } = getNotionConfig();
  const trimmed = topicName.trim();
  if (!trimmed) return false;

  try {
    const existing = await getExistingTopicOptions();
    if (existing.some((t) => t.toLowerCase() === trimmed.toLowerCase())) {
      return true; // Already exists
    }

    const newOptions = [...existing.map((name) => ({ name })), { name: trimmed }];

    await withNotionRetry(() =>
      client.databases.update({
        database_id: databaseId,
        properties: {
          Topic: {
            select: {
              options: newOptions,
            },
          },
        },
      })
    );

    return true;
  } catch (err: any) {
    console.warn(`[Notion] Failed to explicitly update database schema with topic "${trimmed}": ${err.message}`);
    // Notion page creation with { select: { name: topic } } often creates it automatically if permissions permit
    return false;
  }
}

/**
 * Create a new record in the Notion database.
 * Falls back gracefully to Status = "Review Required" if the topic cannot be selected.
 */
export async function createNotionRecord(
  input: CreateNotionRecordInput
): Promise<NotionLinkRecord> {
  const client = getNotionClient();
  const { databaseId } = getNotionConfig();

  const dateValue = input.dateAdded
    ? input.dateAdded.split("T")[0] // YYYY-MM-DD
    : new Date().toISOString().split("T")[0];

  const buildProperties = (useTopic: boolean, overrideStatus?: Status) => {
    const props: any = {
      Name: {
        title: [
          {
            text: {
              content: input.name.slice(0, 200) || "Untitled Link",
            },
          },
        ],
      },
      URL: {
        url: input.url,
      },
      "Content Type": {
        select: {
          name: input.contentType,
        },
      },
      Relevance: {
        select: {
          name: input.relevance,
        },
      },
      Status: {
        select: {
          name: overrideStatus || input.status || "New",
        },
      },
      Source: {
        select: {
          name: input.source,
        },
      },
      "Date Added": {
        date: {
          start: dateValue,
        },
      },
      Summary: {
        rich_text: createRichTextPayload(input.summary),
      },
      Subtopic: {
        rich_text: createRichTextPayload(
          input.subtopic || (!useTopic ? `Suggested topic: ${input.topic}` : "")
        ),
      },
    };

    if (useTopic && input.topic) {
      props.Topic = {
        select: {
          name: input.topic,
        },
      };
    }

    if (typeof input.aiConfidence === "number") {
      props["AI Confidence"] = {
        number: Math.round(input.aiConfidence * 100) / 100,
      };
    }

    return props;
  };

  try {
    // Attempt standard creation with topic
    const page: any = await withNotionRetry(() =>
      client.pages.create({
        parent: { database_id: databaseId },
        properties: buildProperties(true),
      })
    );
    return mapPageToRecord(page);
  } catch (error: any) {
    console.warn(
      `[Notion] Failed to insert with topic "${input.topic}", trying fallback without topic: ${error.message}`
    );

    // Fallback: save without Topic, set Status to Review Required, preserve topic in Subtopic
    try {
      const page: any = await withNotionRetry(() =>
        client.pages.create({
          parent: { database_id: databaseId },
          properties: buildProperties(false, "Review Required"),
        })
      );
      return mapPageToRecord(page);
    } catch (fallbackError: any) {
      console.error("[Notion] Critical insertion error:", fallbackError);
      throw fallbackError;
    }
  }
}

/**
 * Find whether a URL already exists in Notion (duplicate detection).
 * Compares exact URL and normalized URL.
 */
export async function findDuplicateUrl(
  targetUrl: string
): Promise<{ isDuplicate: boolean; existingRecord?: NotionLinkRecord }> {
  const client = getNotionClient();
  const { databaseId } = getNotionConfig();

  const normalizedTarget = normalizeUrlForComparison(targetUrl);

  try {
    // 1. Direct exact URL query in Notion
    const response: any = await withNotionRetry(() =>
      client.databases.query({
        database_id: databaseId,
        filter: {
          property: "URL",
          url: {
            equals: targetUrl,
          },
        },
        page_size: 1,
      })
    );

    if (response.results && response.results.length > 0) {
      return {
        isDuplicate: true,
        existingRecord: mapPageToRecord(response.results[0]),
      };
    }

    // 2. Fetch recent records to compare normalized canonical URLs
    const recentQuery: any = await withNotionRetry(() =>
      client.databases.query({
        database_id: databaseId,
        page_size: 100,
      })
    );

    for (const page of recentQuery.results || []) {
      const existingUrl = page.properties?.URL?.url;
      if (existingUrl) {
        const normalizedExisting = normalizeUrlForComparison(existingUrl);
        if (normalizedExisting === normalizedTarget) {
          return {
            isDuplicate: true,
            existingRecord: mapPageToRecord(page),
          };
        }
      }
    }

    return { isDuplicate: false };
  } catch (error: any) {
    console.error("[Notion] Duplicate check failed:", error.message);
    return { isDuplicate: false };
  }
}

/**
 * Fetch records from Notion with filtering, searching, and pagination.
 */
export async function getNotionRecords(params: NotionQueryParams = {}): Promise<{
  records: NotionLinkRecord[];
  nextCursor: string | null;
  hasMore: boolean;
}> {
  const client = getNotionClient();
  const { databaseId } = getNotionConfig();

  const filters: any[] = [];

  if (params.topic) {
    filters.push({
      property: "Topic",
      select: { equals: params.topic },
    });
  }

  if (params.contentType) {
    filters.push({
      property: "Content Type",
      select: { equals: params.contentType },
    });
  }

  if (params.relevance) {
    filters.push({
      property: "Relevance",
      select: { equals: params.relevance },
    });
  }

  if (params.status) {
    filters.push({
      property: "Status",
      select: { equals: params.status },
    });
  }

  if (params.source) {
    filters.push({
      property: "Source",
      select: { equals: params.source },
    });
  }

  if (params.search) {
    filters.push({
      or: [
        {
          property: "Name",
          title: { contains: params.search },
        },
        {
          property: "Summary",
          rich_text: { contains: params.search },
        },
        {
          property: "Subtopic",
          rich_text: { contains: params.search },
        },
      ],
    });
  }

  const queryPayload: any = {
    database_id: databaseId,
    page_size: params.pageSize || 50,
  };

  if (params.cursor) {
    queryPayload.start_cursor = params.cursor;
  }

  if (filters.length === 1) {
    queryPayload.filter = filters[0];
  } else if (filters.length > 1) {
    queryPayload.filter = { and: filters };
  }

  // Sorting
  const sortDirection =
    params.sortOrder === "ascending" ? "ascending" : "descending";
  if (params.sortBy === "name") {
    queryPayload.sorts = [{ property: "Name", direction: sortDirection }];
  } else if (params.sortBy === "aiConfidence") {
    queryPayload.sorts = [
      { property: "AI Confidence", direction: sortDirection },
    ];
  } else {
    // Default sort by Date Added descending
    queryPayload.sorts = [
      { property: "Date Added", direction: sortDirection },
    ];
  }

  const response: any = await withNotionRetry(() =>
    client.databases.query(queryPayload)
  );

  const records = (response.results || []).map(mapPageToRecord);

  return {
    records,
    nextCursor: response.next_cursor || null,
    hasMore: Boolean(response.has_more),
  };
}

/**
 * Update an existing Notion record.
 */
export async function updateNotionRecord(
  pageId: string,
  input: UpdateNotionRecordInput
): Promise<NotionLinkRecord> {
  const client = getNotionClient();

  const properties: any = {};

  if (input.name) {
    properties.Name = {
      title: [{ text: { content: input.name } }],
    };
  }

  if (input.url) {
    properties.URL = { url: input.url };
  }

  if (input.contentType) {
    properties["Content Type"] = {
      select: { name: input.contentType },
    };
  }

  if (input.topic) {
    properties.Topic = {
      select: { name: input.topic },
    };
  }

  if (input.subtopic !== undefined) {
    properties.Subtopic = {
      rich_text: createRichTextPayload(input.subtopic),
    };
  }

  if (input.summary !== undefined) {
    properties.Summary = {
      rich_text: createRichTextPayload(input.summary),
    };
  }

  if (input.relevance) {
    properties.Relevance = {
      select: { name: input.relevance },
    };
  }

  if (input.status) {
    properties.Status = {
      select: { name: input.status },
    };
  }

  if (input.source) {
    properties.Source = {
      select: { name: input.source },
    };
  }

  if (typeof input.aiConfidence === "number") {
    properties["AI Confidence"] = {
      number: input.aiConfidence,
    };
  }

  const updatedPage: any = await withNotionRetry(() =>
    client.pages.update({
      page_id: pageId,
      properties,
    })
  );

  return mapPageToRecord(updatedPage);
}

/**
 * Archive a Notion page (soft delete).
 */
export async function archiveNotionRecord(pageId: string): Promise<boolean> {
  const client = getNotionClient();
  await withNotionRetry(() =>
    client.pages.update({
      page_id: pageId,
      archived: true,
    })
  );
  return true;
}

/**
 * Retrieve high-level dashboard statistics and topic breakdown.
 */
export async function getDashboardStats(): Promise<{
  totalLinks: number;
  addedToday: number;
  highRelevanceCount: number;
  pendingReviewCount: number;
  topicsCount: number;
  topics: NotionTopicStats[];
  recentActivity: NotionLinkRecord[];
}> {
  const client = getNotionClient();
  const { databaseId } = getNotionConfig();

  // Query up to 100 recent pages to calculate live stats
  const response: any = await withNotionRetry(() =>
    client.databases.query({
      database_id: databaseId,
      page_size: 100,
      sorts: [{ property: "Date Added", direction: "descending" }],
    })
  );

  const records: NotionLinkRecord[] = (response.results || []).map(mapPageToRecord);

  const todayStr = new Date().toISOString().split("T")[0];

  let addedToday = 0;
  let highRelevanceCount = 0;
  let pendingReviewCount = 0;
  const topicCounts: Record<string, number> = {};

  records.forEach((r) => {
    if (r.dateAdded && r.dateAdded.startsWith(todayStr)) {
      addedToday++;
    }
    if (r.relevance === "High") {
      highRelevanceCount++;
    }
    if (r.status === "Review Required") {
      pendingReviewCount++;
    }
    if (r.topic) {
      topicCounts[r.topic] = (topicCounts[r.topic] || 0) + 1;
    }
  });

  // Also include topics defined in schema that may have 0 links (graceful fallback)
  try {
    const schemaTopics = await getExistingTopicOptions();
    schemaTopics.forEach((t) => {
      if (topicCounts[t] === undefined) {
        topicCounts[t] = 0;
      }
    });
  } catch (err: any) {
    console.warn("[getDashboardStats] Schema topic fetch skipped:", err.message);
  }

  const topics: NotionTopicStats[] = Object.entries(topicCounts)
    .map(([name, count]) => ({ name, count }))
    .sort((a, b) => b.count - a.count);

  return {
    totalLinks: records.length,
    addedToday,
    highRelevanceCount,
    pendingReviewCount,
    topicsCount: Object.keys(topicCounts).length,
    topics,
    recentActivity: records.slice(0, 10),
  };
}
