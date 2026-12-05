import { NextRequest, NextResponse } from "next/server";
import {
  ensureWhatsAppListenerBooted,
  getWhatsAppListenerStatus,
  startWhatsAppListener,
  stopWhatsAppListener,
  updateWhatsAppAutoConfig,
} from "@/lib/whatsapp/listener";

export const dynamic = "force-dynamic";

export async function GET() {
  ensureWhatsAppListenerBooted();
  return NextResponse.json({
    success: true,
    ...getWhatsAppListenerStatus(),
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { action, config } = body;

    if (action === "connect") {
      await startWhatsAppListener();
      return NextResponse.json({
        success: true,
        ...getWhatsAppListenerStatus(),
      });
    }

    if (action === "disconnect") {
      await stopWhatsAppListener(false);
      return NextResponse.json({
        success: true,
        ...getWhatsAppListenerStatus(),
      });
    }

    if (action === "logout") {
      await stopWhatsAppListener(true);
      return NextResponse.json({
        success: true,
        ...getWhatsAppListenerStatus(),
      });
    }

    if (action === "updateConfig" && config) {
      updateWhatsAppAutoConfig(config);
      return NextResponse.json({
        success: true,
        ...getWhatsAppListenerStatus(),
      });
    }

    return NextResponse.json(
      { success: false, error: "Invalid action." },
      { status: 400 }
    );
  } catch (error: any) {
    console.error("[API /api/whatsapp/auto] Error:", error.message);
    return NextResponse.json(
      { success: false, error: error.message || "Operation failed." },
      { status: 500 }
    );
  }
}
