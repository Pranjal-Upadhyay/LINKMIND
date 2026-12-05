import { NextResponse } from "next/server";
import { getNotionConfig, getNotionClient } from "@/lib/notion/client";
import { ensureWhatsAppListenerBooted } from "@/lib/whatsapp/listener";

export const dynamic = "force-dynamic";

export async function GET() {
  ensureWhatsAppListenerBooted();
  const notionConfig = getNotionConfig();
  const groqApiKey = process.env.GROQ_API_KEY?.trim();
  const groqModel = process.env.GROQ_MODEL || "llama-3.3-70b-versatile";
  const whatsappVerifyToken = process.env.WHATSAPP_VERIFY_TOKEN?.trim();
  const whatsappAccessToken = process.env.WHATSAPP_ACCESS_TOKEN?.trim();

  let notionConnected = false;
  let notionError: string | null = null;
  let databaseTitle = "";

  if (notionConfig.isConfigured) {
    try {
      const client = getNotionClient();
      const db: any = await client.databases.retrieve({
        database_id: notionConfig.databaseId,
      });
      notionConnected = true;
      databaseTitle = db.title?.[0]?.plain_text || "Saved Links";
    } catch (err: any) {
      notionConnected = false;
      notionError = err.message || "Failed to reach Notion database";
    }
  }

  return NextResponse.json({
    status: "ok",
    timestamp: new Date().toISOString(),
    services: {
      notion: {
        configured: notionConfig.isConfigured,
        connected: notionConnected,
        databaseId: notionConfig.databaseId
          ? `${notionConfig.databaseId.slice(0, 6)}...${notionConfig.databaseId.slice(-4)}`
          : null,
        databaseTitle,
        error: notionError,
      },
      groq: {
        configured: Boolean(groqApiKey),
        model: groqModel,
        provider: groqApiKey ? "Groq LLM" : "Heuristic Rule-Based Fallback",
      },
      whatsapp: {
        configured: Boolean(whatsappVerifyToken && whatsappAccessToken),
        webhookReady: Boolean(whatsappVerifyToken),
        apiVersion: process.env.WHATSAPP_API_VERSION || "v20.0",
      },
    },
  });
}
