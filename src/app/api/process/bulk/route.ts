import { NextRequest, NextResponse } from "next/server";
import { processLinkPipeline } from "@/lib/pipeline/link-processor";
import { isValidUrl } from "@/lib/extractor/security";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { urls, userNotes, skipNotionInsert } = body;

    if (!Array.isArray(urls) || urls.length === 0) {
      return NextResponse.json(
        { error: "Expected an array of URLs in 'urls' field." },
        { status: 400 }
      );
    }

    // Limit bulk size per request to prevent timeouts
    const maxBulk = 25;
    const targetUrls = urls.slice(0, maxBulk);

    const results: Array<{
      url: string;
      success: boolean;
      data?: any;
      error?: string;
    }> = [];

    for (const rawUrl of targetUrls) {
      const trimmed = typeof rawUrl === "string" ? rawUrl.trim() : "";
      if (!trimmed || !isValidUrl(trimmed)) {
        results.push({
          url: trimmed,
          success: false,
          error: "Invalid URL syntax",
        });
        continue;
      }

      try {
        const itemResult = await processLinkPipeline({
          url: trimmed,
          userNotes,
          skipNotionInsert: Boolean(skipNotionInsert),
        });

        results.push({
          url: trimmed,
          success: true,
          data: itemResult,
        });
      } catch (err: any) {
        results.push({
          url: trimmed,
          success: false,
          error: err.message || "Pipeline failed",
        });
      }
    }

    return NextResponse.json({
      success: true,
      total: targetUrls.length,
      processed: results.length,
      results,
    });
  } catch (err: any) {
    return NextResponse.json(
      { error: err.message || "Failed to process bulk URLs" },
      { status: 500 }
    );
  }
}
