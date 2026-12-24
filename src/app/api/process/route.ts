import { NextRequest, NextResponse } from "next/server";
import { processLinkPipeline } from "@/lib/pipeline/link-processor";
import { isValidUrl, isSafeExternalUrl } from "@/lib/extractor/security";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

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

    let targetUrl = url.trim();
    let extractedNote = userNotes;

    // If the input is not a direct URL, extract the first URL from the text (e.g. from WhatsApp share sheet)
    if (!isValidUrl(targetUrl)) {
      const match = targetUrl.match(/https?:\/\/[^\s<>"{}|\\^`[\]]+/i);
      if (match) {
        extractedNote = targetUrl.replace(match[0], "").trim() || userNotes;
        targetUrl = match[0].replace(/[.,;!?]+$/, "");
      } else {
        return NextResponse.json(
          { error: "No valid http or https link found in the shared text." },
          { status: 400 }
        );
      }
    }

    const ssrfCheck = isSafeExternalUrl(targetUrl);
    if (!ssrfCheck.safe) {
      return NextResponse.json(
        { error: `Security check rejected URL: ${ssrfCheck.reason}` },
        { status: 403 }
      );
    }

    const result = await processLinkPipeline({
      url: targetUrl,
      userNotes: extractedNote,
      sourceOverride: sourceOverride || (targetUrl.includes("whatsapp") ? "WhatsApp" : undefined),
      skipNotionInsert: Boolean(skipNotionInsert),
    });

    return NextResponse.json({
      success: true,
      // One line a phone shortcut can show as its notification
      message: result.isDuplicate
        ? `Already in LinkMind: ${result.existingRecord?.name || targetUrl}`
        : `Saved to LinkMind: ${result.classification.title}`,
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
