export type ContentType =
  | "Tutorial"
  | "GitHub Repository"
  | "Article"
  | "Documentation"
  | "Tool"
  | "Video"
  | "Social Media Post"
  | "Research Paper"
  | "Other";

export type Relevance = "High" | "Medium" | "Low";

export type Status = "New" | "Review Required" | "Read" | "Archived";

export type Source =
  | "WhatsApp"
  | "GitHub"
  | "X / Twitter"
  | "YouTube"
  | "Website"
  | "Other";

export interface NotionLinkRecord {
  id: string;
  name: string;
  url: string;
  contentType: ContentType;
  topic: string;
  subtopic?: string;
  summary?: string;
  relevance: Relevance;
  aiConfidence?: number;
  status: Status;
  source: Source;
  dateAdded: string; // ISO date
  createdAt?: string; // ISO timestamp, orders links added on the same day
  notionUrl?: string;
}

export interface CreateNotionRecordInput {
  name: string;
  url: string;
  contentType: ContentType;
  topic: string;
  subtopic?: string;
  summary?: string;
  relevance: Relevance;
  aiConfidence?: number;
  status?: Status;
  source: Source;
  dateAdded?: string;
}

export interface UpdateNotionRecordInput {
  name?: string;
  url?: string;
  contentType?: ContentType;
  topic?: string;
  subtopic?: string;
  summary?: string;
  relevance?: Relevance;
  aiConfidence?: number;
  status?: Status;
  source?: Source;
}

export interface NotionQueryParams {
  search?: string;
  topic?: string;
  contentType?: ContentType;
  relevance?: Relevance;
  status?: Status;
  source?: Source;
  cursor?: string;
  pageSize?: number;
  sortBy?: "dateAdded" | "name" | "relevance" | "aiConfidence";
  sortOrder?: "ascending" | "descending";
}

export interface NotionTopicStats {
  name: string;
  count: number;
  color?: string;
}
