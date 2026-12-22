import { NextRequest, NextResponse } from "next/server";
import { getDashboardStats } from "@/lib/notion/service";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

export async function GET(req: NextRequest) {
  try {
    const stats = await getDashboardStats(req.nextUrl.searchParams.has("fresh"));
    return NextResponse.json(stats);
  } catch (error: any) {
    console.error("[API /api/stats] Error:", error.message);
    return NextResponse.json(
      {
        totalLinks: 0,
        addedToday: 0,
        highRelevanceCount: 0,
        pendingReviewCount: 0,
        topicsCount: 0,
        topics: [],
        recentActivity: [],
        error: error.message || "Failed to load dashboard statistics",
      },
      { status: 200 }
    );
  }
}
