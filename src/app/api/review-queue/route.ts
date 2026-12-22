import { NextRequest, NextResponse } from "next/server";
import {
  archiveNotionRecord,
  getAllNotionRecords,
  getExistingTopicOptions,
  updateNotionRecord,
} from "@/lib/notion/service";
import { autoReviewRecord, AutoReviewResult } from "@/lib/review/auto-review";
import { getJobs, updateJob } from "@/lib/storage/inbox-store";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET() {
  try {
    // 1. Fetch links from Notion with status = "Review Required"
    const records = await getAllNotionRecords({ status: "Review Required" });

    // 2. Fetch jobs from inbox store that need review
    const pendingJobs = getJobs().filter((j) => j.status === "Needs Review");

    return NextResponse.json({
      reviewItems: records,
      pendingJobs,
      totalPending: records.length,
    });
  } catch (error: any) {
    console.error("[API /api/review-queue GET] Error:", error.message);
    return NextResponse.json(
      { error: error.message || "Failed to load review queue" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, id, jobId, updates } = body;

    // Settle a few queued links per request, so each one finishes in time
    if (action === "auto") {
      const held = new Set<string>(Array.isArray(body.skip) ? body.skip : []);
      const queue = (await getAllNotionRecords({ status: "Review Required" })).filter(
        (r) => !held.has(r.id)
      );
      const topics = await getExistingTopicOptions();
      const deadline = Date.now() + 25_000;
      const results: AutoReviewResult[] = [];

      for (const record of queue.slice(0, 5)) {
        if (Date.now() > deadline) break;
        try {
          results.push(await autoReviewRecord(record, topics));
        } catch (err: any) {
          console.warn(`[Auto Review] ${record.id} failed:`, err.message);
          results.push({
            id: record.id,
            name: record.name,
            url: record.url,
            topic: record.topic,
            relevance: record.relevance,
            action: "hold",
            reason: "Something went wrong while checking this link.",
          });
        }
      }
      return NextResponse.json({ results, remaining: queue.length - results.length });
    }

    // Handle Notion record action
    if (id) {
      if (action === "approve") {
        const approved = await updateNotionRecord(id, {
          status: "New",
          ...(updates || {}),
        });
        return NextResponse.json({ success: true, record: approved });
      }

      if (action === "update") {
        const updated = await updateNotionRecord(id, updates || {});
        return NextResponse.json({ success: true, record: updated });
      }

      if (action === "reject") {
        await archiveNotionRecord(id);
        return NextResponse.json({ success: true, archived: true });
      }
    }

    // Handle Inbox Job action
    if (jobId) {
      if (action === "dismiss") {
        updateJob(jobId, { status: "Completed" });
        return NextResponse.json({ success: true });
      }
    }

    return NextResponse.json({ error: "Invalid action or parameters" }, { status: 400 });
  } catch (error: any) {
    console.error("[API /api/review-queue POST] Error:", error.message);
    return NextResponse.json(
      { error: error.message || "Failed to update review item" },
      { status: 500 }
    );
  }
}
