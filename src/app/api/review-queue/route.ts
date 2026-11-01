import { NextRequest, NextResponse } from "next/server";
import {
  archiveNotionRecord,
  getNotionRecords,
  updateNotionRecord,
} from "@/lib/notion/service";
import { getJobs, updateJob } from "@/lib/storage/inbox-store";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    // 1. Fetch links from Notion with status = "Review Required"
    const { records } = await getNotionRecords({
      status: "Review Required",
      pageSize: 50,
    });

    // 2. Fetch jobs from inbox store that need review
    const pendingJobs = getJobs().filter((j) => j.status === "Needs Review");

    return NextResponse.json({
      reviewItems: records,
      pendingJobs,
      totalPending: records.length + pendingJobs.length,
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
