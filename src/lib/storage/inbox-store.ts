import fs from "fs";
import path from "path";
import { AIClassificationResult } from "../ai/types";
import { NotionLinkRecord } from "../notion/types";

export type JobStatus = "Pending" | "Processing" | "Completed" | "Failed" | "Needs Review";

export interface ProcessingJob {
  id: string;
  url: string;
  userNotes?: string;
  source: string;
  status: JobStatus;
  progressStep: string;
  createdAt: string;
  completedAt?: string;
  error?: string;
  result?: {
    classification?: AIClassificationResult;
    notionRecord?: NotionLinkRecord;
    isDuplicate?: boolean;
    existingRecord?: NotionLinkRecord;
  };
}

const STORAGE_FILE = path.join(process.cwd(), ".linkmind_inbox.json");

// In-memory cache synced with local JSON file
let jobsCache: ProcessingJob[] | null = null;

function loadJobs(): ProcessingJob[] {
  if (jobsCache !== null) return jobsCache;

  try {
    if (fs.existsSync(STORAGE_FILE)) {
      const data = fs.readFileSync(STORAGE_FILE, "utf-8");
      jobsCache = JSON.parse(data);
      return jobsCache || [];
    }
  } catch (err: any) {
    console.warn("[Storage] Could not load inbox store:", err.message);
  }

  jobsCache = [];
  return jobsCache;
}

function saveJobs(): void {
  if (!jobsCache) return;
  try {
    fs.writeFileSync(STORAGE_FILE, JSON.stringify(jobsCache.slice(0, 200), null, 2));
  } catch (err: any) {
    console.warn("[Storage] Could not persist inbox store:", err.message);
  }
}

export function createJob(url: string, userNotes?: string, source: string = "Website"): ProcessingJob {
  const jobs = loadJobs();
  const job: ProcessingJob = {
    id: `job_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    url,
    userNotes,
    source,
    status: "Pending",
    progressStep: "Initialized",
    createdAt: new Date().toISOString(),
  };

  jobs.unshift(job);
  saveJobs();
  return job;
}

export function updateJob(
  id: string,
  updates: Partial<Omit<ProcessingJob, "id" | "createdAt">>
): ProcessingJob | null {
  const jobs = loadJobs();
  const index = jobs.findIndex((j) => j.id === id);
  if (index === -1) return null;

  jobs[index] = {
    ...jobs[index],
    ...updates,
  };

  saveJobs();
  return jobs[index];
}

export function getJobs(): ProcessingJob[] {
  return loadJobs();
}

export function getJob(id: string): ProcessingJob | undefined {
  return loadJobs().find((j) => j.id === id);
}

export function deleteJob(id: string): boolean {
  const jobs = loadJobs();
  const filtered = jobs.filter((j) => j.id !== id);
  if (filtered.length !== jobs.length) {
    jobsCache = filtered;
    saveJobs();
    return true;
  }
  return false;
}
