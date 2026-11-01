import { NextRequest, NextResponse } from "next/server";
import { createNotionRecord, getNotionRecords } from "@/lib/notion/service";
import { ContentType, Relevance, Source, Status } from "@/lib/notion/types";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);

    const search = searchParams.get("search") || undefined;
    const topic = searchParams.get("topic") || undefined;
    const contentType = (searchParams.get("contentType") as ContentType) || undefined;
    const relevance = (searchParams.get("relevance") as Relevance) || undefined;
    const status = (searchParams.get("status") as Status) || undefined;
    const source = (searchParams.get("source") as Source) || undefined;
    const cursor = searchParams.get("cursor") || undefined;
    const pageSize = searchParams.get("pageSize")
      ? parseInt(searchParams.get("pageSize")!, 10)
      : 50;
    const sortBy = (searchParams.get("sortBy") as any) || "dateAdded";
    const sortOrder = (searchParams.get("sortOrder") as any) || "descending";

    const data = await getNotionRecords({
      search,
      topic,
      contentType,
      relevance,
      status,
      source,
      cursor,
      pageSize,
      sortBy,
      sortOrder,
    });

    return NextResponse.json(data);
  } catch (error: any) {
    console.error("[API /api/links GET] Error:", error.message);
    return NextResponse.json(
      { error: error.message || "Failed to fetch links from Notion" },
      { status: 500 }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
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
    } = body;

    if (!name || !url) {
      return NextResponse.json(
        { error: "Name and URL are required fields." },
        { status: 400 }
      );
    }

    const record = await createNotionRecord({
      name,
      url,
      contentType: contentType || "Other",
      topic: topic || "General",
      subtopic,
      summary,
      relevance: relevance || "Medium",
      aiConfidence,
      status: status || "New",
      source: source || "Website",
    });

    return NextResponse.json({ success: true, record }, { status: 201 });
  } catch (error: any) {
    console.error("[API /api/links POST] Error:", error.message);
    return NextResponse.json(
      { error: error.message || "Failed to create link in Notion" },
      { status: 500 }
    );
  }
}
