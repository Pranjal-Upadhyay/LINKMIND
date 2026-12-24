import { NextRequest, NextResponse } from "next/server";
import {
  handleIncomingWhatsAppMessages,
  parseWhatsAppPayload,
  verifyWhatsAppWebhook,
} from "@/lib/whatsapp/handler";

export const dynamic = "force-dynamic";
export const maxDuration = 60;

/**
 * Meta WhatsApp Cloud API Verification GET request.
 */
export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const mode = searchParams.get("hub.mode");
  const token = searchParams.get("hub.verify_token");
  const challenge = searchParams.get("hub.challenge");

  const verification = verifyWhatsAppWebhook(mode, token, challenge);

  if (verification.isValid && verification.challenge) {
    return new Response(verification.challenge, {
      status: 200,
      headers: { "Content-Type": "text/plain" },
    });
  }

  return NextResponse.json(
    {
      error: "Verification failed. Check WHATSAPP_VERIFY_TOKEN in .env.local.",
    },
    { status: 403 }
  );
}

/**
 * Incoming WhatsApp Message Webhook POST handler.
 */
export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.json();

    const messages = parseWhatsAppPayload(rawBody);

    if (messages.length > 0) {
      const result = await handleIncomingWhatsAppMessages(messages);
      console.log(
        `[WhatsApp Webhook] messages=${messages.length} links=${result.processedUrls} failed=${result.failedUrls} repeats=${result.skippedDuplicates}`
      );

      // A non-200 makes Meta send the message again later. Links that were already
      // saved are caught by the duplicate check, so nothing is added twice.
      if (result.failedUrls > 0) {
        return NextResponse.json({ status: "RETRY", failed: result.failedUrls }, { status: 500 });
      }
    }

    return NextResponse.json({ status: "EVENT_RECEIVED", received: messages.length });
  } catch (error: any) {
    console.error("[WhatsApp Webhook] Parsing error:", error.message);
    // Still return 200 OK to Meta so it does not retry corrupt payloads indefinitely
    return NextResponse.json({ status: "ERROR_PARSING", error: error.message }, { status: 200 });
  }
}
