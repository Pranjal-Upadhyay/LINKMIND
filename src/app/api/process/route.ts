import { NextRequest, NextResponse } from "next/server";
import { processLinkPipeline } from "@/lib/pipeline/link-processor";
import { isValidUrl, isSafeExternalUrl } from "@/lib/extractor/security";

export const dynamic = "force-dynamic";

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { url, userNotes, sourceOverride, skipNotionInsert } = body;

    if (!url || typeof url !== "string") {
      return NextResponse.json(
        { error: "A valid URL string is required." },
        { status: 400 }
      );
    }

    const trimmedUrl = url.trim();
    if (!isValidUrl(trimmedUrl)) {
      return NextResponse.json(
        { error: "Invalid URL format. Please provide a valid http or https link." },
        { status: 400 }
      );
    }

    const ssrfCheck = isSafeExternalUrl(trimmedUrl);
    if (!ssrfCheck.safe) {
      return NextResponse.json(
        { error: `Security check rejected URL: ${ssrfCheck.reason}` },
        { status: 403 }
      );
    }

    const result = await processLinkPipeline({
      url: trimmedUrl,
      userNotes,
      sourceOverride,
      skipNotionInsert: Boolean(skipNotionInsert),
    });

    return NextResponse.json({
      success: true,
      data: result,
    });
  } catch (error: any) {
    console.error("[API /api/process] Pipeline processing failed:", error.message);
    return NextResponse.json(
      {
        success: false,
        error: error.message || "Failed to process link pipeline.",
      },
      { status: 500 }
    );
  }
}
