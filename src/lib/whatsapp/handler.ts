import crypto from "crypto";
import { isSafeExternalUrl, isValidUrl } from "../extractor/security";
import { processLinkPipeline } from "../pipeline/link-processor";

// In-memory set to prevent duplicate webhook event processing
const processedMessageIds = new Set<string>();

/**
 * Verifies GET webhook challenge from Meta WhatsApp Cloud API.
 */
export function verifyWhatsAppWebhook(
  mode: string | null,
  token: string | null,
  challenge: string | null
): { isValid: boolean; challenge?: string } {
  const expectedToken = process.env.WHATSAPP_VERIFY_TOKEN;

  // If verify token is not set yet, reject with diagnostic
  if (!expectedToken) {
    console.warn("[WhatsApp Webhook] WHATSAPP_VERIFY_TOKEN is not configured.");
    return { isValid: false };
  }

  if (mode === "subscribe" && token === expectedToken && challenge) {
    return { isValid: true, challenge };
  }

  return { isValid: false };
}

/**
 * Validates HMAC SHA-256 signature from Meta if app secret is provided.
 */
export function validateWhatsAppSignature(
  rawBody: string,
  signatureHeader: string | null
): boolean {
  const appSecret = process.env.WHATSAPP_APP_SECRET;
  if (!appSecret || !signatureHeader) return true; // Signature check is optional if secret not configured

  try {
    const signature = signatureHeader.replace("sha256=", "");
    const hmac = crypto.createHmac("sha256", appSecret);
    const expected = hmac.update(rawBody).digest("hex");
    return crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expected));
  } catch {
    return false;
  }
}

/**
 * Extracts all valid HTTP/HTTPS URLs from raw text.
 */
export function extractUrlsFromText(text: string): string[] {
  if (!text) return [];
  const urlRegex = /https?:\/\/[^\s<>"{}|\\^`[\]]+/gi;
  const matches = text.match(urlRegex) || [];
  return Array.from(new Set(matches.map((u) => u.replace(/[.,;!?]+$/, ""))));
}

export interface IncomingWhatsAppMessage {
  from: string; // Phone number e.g. "15551234567"
  id: string; // Meta message ID
  timestamp: string;
  text?: string;
  urls: string[];
}

/**
 * Parses Meta's official WhatsApp Business Cloud payload.
 */
export function parseWhatsAppPayload(payload: any): IncomingWhatsAppMessage[] {
  const results: IncomingWhatsAppMessage[] = [];

  try {
    const entries = payload.entry || [];
    for (const entry of entries) {
      for (const change of entry.changes || []) {
        const value = change.value;
        if (!value || !value.messages) continue;

        for (const msg of value.messages) {
          const fromNumber = msg.from;
          const msgId = msg.id;
          const timestamp = msg.timestamp;

          let textContent = "";
          if (msg.type === "text" && msg.text?.body) {
            textContent = msg.text.body;
          } else {
            // Links are often shared as the caption of a photo, video or document
            textContent = msg[msg.type]?.caption || "";
          }

          const urls = extractUrlsFromText(textContent);

          results.push({
            from: fromNumber,
            id: msgId,
            timestamp,
            text: textContent,
            urls,
          });
        }
      }
    }
  } catch (err: any) {
    console.error("[WhatsApp] Failed to parse payload:", err.message);
  }

  return results;
}

/**
 * Processes incoming WhatsApp messages asynchronously.
 */
export async function handleIncomingWhatsAppMessages(
  messages: IncomingWhatsAppMessage[],
  processLink: typeof processLinkPipeline = processLinkPipeline
): Promise<{ processedUrls: number; skippedDuplicates: number; failedUrls: number }> {
  let processedUrls = 0;
  let failedUrls = 0;
  let skippedDuplicates = 0;

  const allowedNumbers = process.env.WHATSAPP_ALLOWED_NUMBERS
    ? process.env.WHATSAPP_ALLOWED_NUMBERS.split(",")
        .map((n) => n.replace(/\D/g, ""))
        .filter(Boolean)
    : null;

  const pipelineTasks: Promise<unknown>[] = [];

  for (const message of messages) {
    const senderDigits = (message.from || "").replace(/\D/g, "");

    // Check sender allowlist if configured
    if (allowedNumbers && allowedNumbers.length > 0 && !allowedNumbers.includes(senderDigits)) {
      console.warn(`[WhatsApp] Ignored message from unauthorized number: ${message.from}`);
      continue;
    }

    // Deduplicate webhook retries
    if (processedMessageIds.has(message.id)) {
      skippedDuplicates++;
      continue;
    }
    processedMessageIds.add(message.id);

    // Keep set bounded to avoid memory leaks
    if (processedMessageIds.size > 2000) {
      const iter = processedMessageIds.values();
      processedMessageIds.delete(iter.next().value!);
    }

    // Queue each URL for processing
    for (const url of message.urls) {
      if (!isValidUrl(url) || !isSafeExternalUrl(url).safe) {
        console.warn("[WhatsApp] Skipped a link that is not a public web address.");
        continue;
      }
      processedUrls++;
      pipelineTasks.push(
        processLink({
          url,
          userNotes: `Received via WhatsApp from ${message.from}. Context: "${message.text || ""}"`,
          sourceOverride: "WhatsApp",
        }).catch((err) => {
          failedUrls++;
          // Forget the message so Meta's retry is processed instead of being skipped as a repeat
          processedMessageIds.delete(message.id);
          console.error(`[WhatsApp Pipeline] Failed to process URL ${url}:`, err.message);
        })
      );
    }
  }

  if (pipelineTasks.length > 0) {
    await Promise.allSettled(pipelineTasks);
  }

  return { processedUrls, skippedDuplicates, failedUrls };
}
