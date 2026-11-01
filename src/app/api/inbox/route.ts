import { NextRequest, NextResponse } from "next/server";
import { getJobs, deleteJob } from "@/lib/storage/inbox-store";

export const dynamic = "force-dynamic";

export async function GET() {
  const jobs = getJobs();
  return NextResponse.json({ jobs });
}

export async function DELETE(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");

    if (!id) {
      return NextResponse.json({ error: "Missing job id" }, { status: 400 });
    }

    const deleted = deleteJob(id);
    return NextResponse.json({ success: deleted });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
