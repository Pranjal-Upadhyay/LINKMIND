import { NextRequest, NextResponse } from "next/server";
import { archiveNotionRecord, updateNotionRecord } from "@/lib/notion/service";

export const dynamic = "force-dynamic";

export async function PATCH(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    if (!id) {
      return NextResponse.json({ error: "Missing link ID" }, { status: 400 });
    }

    const updates = await req.json();
    const updated = await updateNotionRecord(id, updates);

    return NextResponse.json({ success: true, record: updated });
  } catch (error: any) {
    console.error("[API /api/links/[id] PATCH] Error:", error.message);
    return NextResponse.json(
      { error: error.message || "Failed to update record" },
      { status: 500 }
    );
  }
}

export async function DELETE(
  req: NextRequest,
  { params }: { params: { id: string } }
) {
  try {
    const { id } = params;
    if (!id) {
      return NextResponse.json({ error: "Missing link ID" }, { status: 400 });
    }

    await archiveNotionRecord(id);
    return NextResponse.json({ success: true, archived: true });
  } catch (error: any) {
    console.error("[API /api/links/[id] DELETE] Error:", error.message);
    return NextResponse.json(
      { error: error.message || "Failed to archive record" },
      { status: 500 }
    );
  }
}
