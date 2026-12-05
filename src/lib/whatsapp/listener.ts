import fs from "fs";
import path from "path";
import makeWASocket, {
  Browsers,
  DisconnectReason,
  fetchLatestBaileysVersion,
  useMultiFileAuthState,
  WASocket,
} from "@whiskeysockets/baileys";
import pino from "pino";
import QRCode from "qrcode";
import { processLinkPipeline } from "../pipeline/link-processor";
import { isSafeExternalUrl } from "../extractor/security";
import { extractUrlsFromText } from "./handler";

export type WhatsAppConnectionStatus =
  | "disconnected"
  | "connecting"
  | "qr"
  | "connected"
  | "error";

export interface WhatsAppAutoConfig {
  enabled: boolean;
  watchedFilters: string[]; // Phone numbers (digits) or contact/group names
  watchSelf: boolean; // Watch "Message Yourself" chat
  watchAll: boolean; // Watch all incoming chats (not recommended unless desired)
  connectedSince?: number; // Unix ms timestamp to avoid ingesting ancient history
}

export interface AutoIngestedEvent {
  id: string;
  url: string;
  senderName: string;
  timestamp: string;
  status: "saved" | "duplicate" | "failed";
  title?: string;
  topic?: string;
  error?: string;
}

interface WhatsAppGlobalState {
  sock: WASocket | null;
  status: WhatsAppConnectionStatus;
  qrDataUrl: string | null;
  phoneNumber: string | null;
  displayName: string | null;
  lastError: string | null;
  recentEvents: AutoIngestedEvent[];
  seenMessageIds: Set<string>;
  groupNameCache: Map<string, string>;
  isStarting: boolean;
  reconnectTimer: NodeJS.Timeout | null;
}

const AUTH_DIR = path.join(process.cwd(), ".whatsapp_auth");
const CONFIG_FILE = path.join(process.cwd(), ".linkmind_whatsapp_config.json");
const SEEN_FILE = path.join(process.cwd(), ".linkmind_whatsapp_seen.json");

const DEFAULT_CONFIG: WhatsAppAutoConfig = {
  enabled: true,
  watchedFilters: [],
  watchSelf: true,
  watchAll: false,
};

declare global {
  // eslint-disable-next-line no-var
  var __linkmindWhatsAppState: WhatsAppGlobalState | undefined;
}

function getState(): WhatsAppGlobalState {
  if (!globalThis.__linkmindWhatsAppState) {
    let seenIds: string[] = [];
    try {
      if (fs.existsSync(SEEN_FILE)) {
        seenIds = JSON.parse(fs.readFileSync(SEEN_FILE, "utf-8"));
      }
    } catch {
      seenIds = [];
    }

    globalThis.__linkmindWhatsAppState = {
      sock: null,
      status: "disconnected",
      qrDataUrl: null,
      phoneNumber: null,
      displayName: null,
      lastError: null,
      recentEvents: [],
      seenMessageIds: new Set(seenIds.slice(-1000)),
      groupNameCache: new Map(),
      isStarting: false,
      reconnectTimer: null,
    };
  }
  return globalThis.__linkmindWhatsAppState;
}

function saveSeenIds(seen: Set<string>) {
  try {
    const arr = Array.from(seen).slice(-1000);
    fs.writeFileSync(SEEN_FILE, JSON.stringify(arr), "utf-8");
  } catch (err: any) {
    console.warn("[WhatsApp Auto] Failed to save seen IDs:", err.message);
  }
}

export function getWhatsAppAutoConfig(): WhatsAppAutoConfig {
  try {
    if (fs.existsSync(CONFIG_FILE)) {
      const parsed = JSON.parse(fs.readFileSync(CONFIG_FILE, "utf-8"));
      return { ...DEFAULT_CONFIG, ...parsed };
    }
  } catch {
    // ignore
  }
  return { ...DEFAULT_CONFIG };
}

export function updateWhatsAppAutoConfig(
  partial: Partial<WhatsAppAutoConfig>
): WhatsAppAutoConfig {
  const current = getWhatsAppAutoConfig();
  const updated: WhatsAppAutoConfig = {
    ...current,
    ...partial,
    watchedFilters: Array.isArray(partial.watchedFilters)
      ? partial.watchedFilters.map((f) => f.trim()).filter(Boolean)
      : current.watchedFilters,
  };
  try {
    fs.writeFileSync(CONFIG_FILE, JSON.stringify(updated, null, 2), "utf-8");
  } catch (err: any) {
    console.error("[WhatsApp Auto] Failed to save config:", err.message);
  }
  return updated;
}

export function hasSavedWhatsAppSession(): boolean {
  try {
    return fs.existsSync(path.join(AUTH_DIR, "creds.json"));
  } catch {
    return false;
  }
}

function normalizeDigits(val: string): string {
  return val.replace(/\D/g, "");
}

function extractMessageText(msg: any): string {
  const m = msg?.message;
  if (!m) return "";
  return (
    m.conversation ||
    m.extendedTextMessage?.text ||
    m.imageMessage?.caption ||
    m.videoMessage?.caption ||
    m.documentMessage?.caption ||
    ""
  );
}

async function resolveGroupName(sock: WASocket, jid: string): Promise<string> {
  const state = getState();
  if (state.groupNameCache.has(jid)) {
    return state.groupNameCache.get(jid) || "";
  }
  try {
    const meta = await sock.groupMetadata(jid);
    const subject = meta?.subject || "";
    if (subject) state.groupNameCache.set(jid, subject);
    return subject;
  } catch {
    return "";
  }
}

async function shouldProcessMessage(
  sock: WASocket,
  msg: any,
  config: WhatsAppAutoConfig
): Promise<{ allowed: boolean; senderLabel: string }> {
  const remoteJid: string = msg.key?.remoteJid || "";
  if (!remoteJid || remoteJid === "status@broadcast") {
    return { allowed: false, senderLabel: "" };
  }

  const pushName: string = msg.pushName || "";
  const isGroup = remoteJid.endsWith("@g.us");
  const groupName = isGroup ? await resolveGroupName(sock, remoteJid) : "";
  const senderLabel = groupName || pushName || remoteJid.split("@")[0] || "WhatsApp";

  // Check if this is "Message Yourself" chat
  const myJidDigits = normalizeDigits((sock.user?.id || "").split(":")[0]);
  const remoteDigits = normalizeDigits(remoteJid.split("@")[0]);
  const altDigits = normalizeDigits((msg.key?.remoteJidAlt || "").split("@")[0]);
  const participantDigits = normalizeDigits(
    (msg.key?.participant || msg.key?.participantAlt || "").split("@")[0]
  );

  const isSelfChat =
    Boolean(myJidDigits) &&
    (remoteDigits === myJidDigits || altDigits === myJidDigits);

  if (isSelfChat && config.watchSelf) {
    return { allowed: true, senderLabel: "Message Yourself" };
  }

  if (config.watchAll) {
    return { allowed: true, senderLabel };
  }

  // Match against watchedFilters (phone numbers or contact/group names)
  for (const filter of config.watchedFilters) {
    const filterDigits = normalizeDigits(filter);
    const filterLower = filter.toLowerCase();

    if (filterDigits.length >= 7) {
      const candidates = [remoteDigits, altDigits, participantDigits].filter(Boolean);
      for (const c of candidates) {
        if (c === filterDigits || c.endsWith(filterDigits) || filterDigits.endsWith(c)) {
          return { allowed: true, senderLabel };
        }
      }
    }

    if (
      filterLower.length >= 2 &&
      (pushName.toLowerCase().includes(filterLower) ||
        groupName.toLowerCase().includes(filterLower))
    ) {
      return { allowed: true, senderLabel };
    }
  }

  return { allowed: false, senderLabel };
}

export async function startWhatsAppListener(): Promise<void> {
  const state = getState();
  if (state.isStarting || state.status === "connected") {
    return;
  }

  state.isStarting = true;
  state.status = "connecting";
  state.lastError = null;
  state.qrDataUrl = null;

  if (state.reconnectTimer) {
    clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
  }

  try {
    if (!fs.existsSync(AUTH_DIR)) {
      fs.mkdirSync(AUTH_DIR, { recursive: true });
    }

    const { state: authState, saveCreds } = await useMultiFileAuthState(AUTH_DIR);
    const { version } = await fetchLatestBaileysVersion();

    const sock = makeWASocket({
      version,
      auth: authState,
      logger: pino({ level: "silent" }) as any,
      browser: Browsers.macOS("LinkMind"),
      syncFullHistory: false,
    });

    state.sock = sock;

    sock.ev.on("creds.update", saveCreds);

    sock.ev.on("connection.update", async (update) => {
      const { connection, lastDisconnect, qr } = update;

      if (qr) {
        try {
          state.qrDataUrl = await QRCode.toDataURL(qr, { width: 280, margin: 2 });
          state.status = "qr";
        } catch (err: any) {
          console.error("[WhatsApp Auto] QR generation error:", err.message);
        }
      }

      if (connection === "open") {
        state.status = "connected";
        state.qrDataUrl = null;
        state.isStarting = false;
        state.lastError = null;
        state.phoneNumber = sock.user?.id?.split(":")[0] || null;
        state.displayName = sock.user?.name || "Linked WhatsApp";

        // Record initial connectedSince if not set so we don't ingest ancient messages
        const cfg = getWhatsAppAutoConfig();
        if (!cfg.connectedSince) {
          updateWhatsAppAutoConfig({ connectedSince: Date.now() - 24 * 60 * 60 * 1000 });
        }
        console.log("[WhatsApp Auto] Connected successfully.");
      }

      if (connection === "close") {
        state.isStarting = false;
        state.sock = null;
        const statusCode = (lastDisconnect?.error as any)?.output?.statusCode;
        const loggedOut = statusCode === DisconnectReason.loggedOut;

        if (loggedOut) {
          state.status = "disconnected";
          state.qrDataUrl = null;
          state.phoneNumber = null;
          state.displayName = null;
          state.lastError = "Logged out from WhatsApp. Please scan QR again.";
          fs.rmSync(AUTH_DIR, { recursive: true, force: true });
        } else {
          state.status = "connecting";
          state.lastError = "Reconnecting to WhatsApp...";
          state.reconnectTimer = setTimeout(() => {
            startWhatsAppListener().catch(() => {});
          }, 4000);
        }
      }
    });

    sock.ev.on("messages.upsert", async ({ messages, type }) => {
      if (type !== "notify" && type !== "append") return;

      const config = getWhatsAppAutoConfig();
      if (!config.enabled) return;

      const minTimestampMs = config.connectedSince || Date.now() - 24 * 60 * 60 * 1000;

      for (const msg of messages) {
        const msgId = msg.key?.id;
        if (!msgId || state.seenMessageIds.has(msgId)) continue;

        // Check message timestamp (Baileys messageTimestamp is in seconds)
        const tsSeconds = Number(msg.messageTimestamp || 0);
        if (tsSeconds > 0 && tsSeconds * 1000 < minTimestampMs) {
          continue;
        }

        const text = extractMessageText(msg);
        if (!text) continue;

        const urls = extractUrlsFromText(text);
        if (urls.length === 0) continue;

        const { allowed, senderLabel } = await shouldProcessMessage(sock, msg, config);
        if (!allowed) continue;

        state.seenMessageIds.add(msgId);
        saveSeenIds(state.seenMessageIds);

        const notes = text
          .replace(/https?:\/\/[^\s<>"{}|\\^`[\]]+/gi, "")
          .trim();
        const userNotes = notes
          ? `WhatsApp (${senderLabel}): ${notes}`
          : `Auto-synced from WhatsApp (${senderLabel})`;

        for (const url of urls) {
          const ssrfCheck = isSafeExternalUrl(url);
          if (!ssrfCheck.safe) continue;

          try {
            const result = await processLinkPipeline({
              url,
              userNotes,
              sourceOverride: "WhatsApp",
            });

            state.recentEvents.unshift({
              id: `${msgId}_${url}`,
              url,
              senderName: senderLabel,
              timestamp: new Date().toISOString(),
              status: result.isDuplicate ? "duplicate" : "saved",
              title: result.classification.title,
              topic: result.classification.topic,
            });
          } catch (err: any) {
            state.recentEvents.unshift({
              id: `${msgId}_${url}`,
              url,
              senderName: senderLabel,
              timestamp: new Date().toISOString(),
              status: "failed",
              error: err.message,
            });
          }

          if (state.recentEvents.length > 25) {
            state.recentEvents = state.recentEvents.slice(0, 25);
          }
        }
      }
    });
  } catch (err: any) {
    state.isStarting = false;
    state.status = "error";
    state.lastError = err.message || "Failed to initialize WhatsApp listener.";
    console.error("[WhatsApp Auto] Error:", err);
  }
}

export async function stopWhatsAppListener(logout = false): Promise<void> {
  const state = getState();
  if (state.reconnectTimer) {
    clearTimeout(state.reconnectTimer);
    state.reconnectTimer = null;
  }

  if (state.sock) {
    try {
      if (logout) {
        await state.sock.logout();
      } else {
        state.sock.end(undefined);
      }
    } catch {
      // ignore
    }
    state.sock = null;
  }

  if (logout && fs.existsSync(AUTH_DIR)) {
    fs.rmSync(AUTH_DIR, { recursive: true, force: true });
  }

  state.isStarting = false;
  state.status = "disconnected";
  state.qrDataUrl = null;
  if (logout) {
    state.phoneNumber = null;
    state.displayName = null;
  }
}

export function getWhatsAppListenerStatus() {
  const state = getState();
  const config = getWhatsAppAutoConfig();
  return {
    status: state.status,
    qrDataUrl: state.qrDataUrl,
    phoneNumber: state.phoneNumber,
    displayName: state.displayName,
    lastError: state.lastError,
    hasSavedSession: hasSavedWhatsAppSession(),
    config,
    recentEvents: state.recentEvents,
  };
}

/**
 * Auto-resume listener if a saved session already exists and auto-sync is enabled.
 */
export function ensureWhatsAppListenerBooted() {
  const state = getState();
  const config = getWhatsAppAutoConfig();
  if (
    config.enabled &&
    hasSavedWhatsAppSession() &&
    state.status === "disconnected" &&
    !state.isStarting
  ) {
    startWhatsAppListener().catch(() => {});
  }
}
