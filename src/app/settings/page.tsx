"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  Brain,
  CheckCircle2,
  Copy,
  Database,
  ExternalLink,
  Key,
  Lock,
  MessageSquare,
  Plus,
  QrCode,
  RefreshCw,
  Server,
  Share2,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Trash2,
  Wifi,
  WifiOff,
  X,
} from "lucide-react";

interface ServiceStatus {
  notion: {
    configured: boolean;
    connected: boolean;
    databaseId: string | null;
    databaseTitle: string;
    error: string | null;
  };
  groq: {
    configured: boolean;
    model: string;
    provider: string;
  };
  whatsapp: {
    configured: boolean;
    webhookReady: boolean;
    apiVersion: string;
  };
}

interface WhatsAppAutoState {
  status: "disconnected" | "connecting" | "qr" | "connected" | "error";
  qrDataUrl: string | null;
  phoneNumber: string | null;
  displayName: string | null;
  lastError: string | null;
  hasSavedSession: boolean;
  config: {
    enabled: boolean;
    watchedFilters: string[];
    watchSelf: boolean;
    watchAll: boolean;
  };
  recentEvents: Array<{
    id: string;
    url: string;
    senderName: string;
    timestamp: string;
    status: "saved" | "duplicate" | "failed";
    title?: string;
    topic?: string;
    error?: string;
  }>;
}

export default function SettingsPage() {
  const [status, setStatus] = useState<ServiceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const [copiedShortcut, setCopiedShortcut] = useState(false);
  const [waAuto, setWaAuto] = useState<WhatsAppAutoState | null>(null);
  const [waBusy, setWaBusy] = useState(false);
  const [newFilter, setNewFilter] = useState("");

  const fetchWhatsAppAuto = async () => {
    try {
      const res = await fetch("/api/whatsapp/auto");
      if (res.ok) {
        const data = await res.json();
        setWaAuto(data);
      }
    } catch {
      // ignore
    }
  };

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const [statusRes] = await Promise.all([
        fetch("/api/status"),
        fetchWhatsAppAuto(),
      ]);
      if (statusRes.ok) {
        const data = await statusRes.json();
        setStatus(data.services);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStatus();
  }, []);

  // Poll WhatsApp state while connecting / waiting for QR / connected
  useEffect(() => {
    if (!waAuto) return;
    if (
      waAuto.status === "connecting" ||
      waAuto.status === "qr" ||
      waAuto.status === "connected"
    ) {
      const interval = setInterval(fetchWhatsAppAuto, waAuto.status === "connected" ? 8000 : 2000);
      return () => clearInterval(interval);
    }
  }, [waAuto?.status]);

  const handleWaAction = async (action: string, config?: any) => {
    try {
      setWaBusy(true);
      const res = await fetch("/api/whatsapp/auto", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action, config }),
      });
      if (res.ok) {
        const data = await res.json();
        setWaAuto(data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setWaBusy(false);
    }
  };

  const addFilter = async () => {
    const trimmed = newFilter.trim();
    if (!trimmed || !waAuto) return;
    const next = Array.from(new Set([...waAuto.config.watchedFilters, trimmed]));
    setNewFilter("");
    await handleWaAction("updateConfig", { watchedFilters: next });
  };

  const removeFilter = async (target: string) => {
    if (!waAuto) return;
    const next = waAuto.config.watchedFilters.filter((f) => f !== target);
    await handleWaAction("updateConfig", { watchedFilters: next });
  };

  const webhookUrl = typeof window !== "undefined"
    ? `${window.location.origin}/api/webhooks/whatsapp`
    : "http://localhost:3000/api/webhooks/whatsapp";

  const shareEndpoint = typeof window !== "undefined"
    ? `${window.location.origin}/api/process`
    : "http://localhost:3000/api/process";

  const copyShareEndpoint = () => {
    navigator.clipboard.writeText(shareEndpoint);
    setCopiedShortcut(true);
    setTimeout(() => setCopiedShortcut(false), 2000);
  };

  const copyWebhookUrl = () => {
    navigator.clipboard.writeText(webhookUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300 max-w-4xl">
      {/* Header */}
      <div className="flex items-center justify-between pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">
            System Settings & Architecture
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Service status, AI model configuration, security isolation, and WhatsApp architecture
          </p>
        </div>

        <button
          onClick={fetchStatus}
          disabled={loading}
          className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
          title="Refresh Status"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {/* Security Isolation Card */}
      <div className="p-4 rounded-xl border border-emerald-500/20 bg-emerald-500/5 flex items-start gap-3">
        <ShieldCheck className="h-5 w-5 text-emerald-500 shrink-0 mt-0.5" />
        <div className="text-xs space-y-1">
          <span className="font-semibold text-foreground block">
            Zero-Trust Credential Isolation Active
          </span>
          <p className="text-muted-foreground">
            All Notion and Groq API tokens remain strictly server-side in Node.js runtime. Secrets are never sent to the browser or printed in client traces. SSRF validation blocks requests targeting local or private IP addresses.
          </p>
        </div>
      </div>

      {/* Service Status Grid */}
      <div className="space-y-4">
        <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
          Connected Integrations
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {/* Notion Status */}
          <div className="p-5 rounded-xl border border-border bg-card space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Database className="h-5 w-5 text-primary" />
                <span className="font-semibold text-sm text-foreground">Notion Database</span>
              </div>
              {status?.notion.connected ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Connected
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-semibold bg-destructive/10 text-destructive">
                  <AlertCircle className="h-3.5 w-3.5" />
                  Disconnected
                </span>
              )}
            </div>

            <div className="text-xs space-y-1 text-muted-foreground">
              <div>
                Database: <span className="font-semibold text-foreground">{status?.notion.databaseTitle || "Saved Links"}</span>
              </div>
              <div className="font-mono text-[11px]">
                ID: {status?.notion.databaseId || "Not set"}
              </div>
            </div>

            {status?.notion.error && (
              <div className="text-xs text-destructive p-2 bg-destructive/5 rounded border border-destructive/10">
                {status.notion.error}
              </div>
            )}
          </div>

          {/* Groq AI Status */}
          <div className="p-5 rounded-xl border border-border bg-card space-y-3">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Brain className="h-5 w-5 text-primary" />
                <span className="font-semibold text-sm text-foreground">Groq AI Engine</span>
              </div>
              {status?.groq.configured ? (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                  <CheckCircle2 className="h-3.5 w-3.5" />
                  Active
                </span>
              ) : (
                <span className="inline-flex items-center gap-1.5 px-2 py-0.5 rounded text-xs font-medium bg-secondary text-muted-foreground">
                  Rule Fallback
                </span>
              )}
            </div>

            <div className="text-xs space-y-1 text-muted-foreground">
              <div>
                Engine: <span className="font-semibold text-foreground">{status?.groq.provider}</span>
              </div>
              <div>
                Active Model: <span className="font-mono text-[11px] text-foreground">{status?.groq.model}</span>
              </div>
            </div>

            {!status?.groq.configured && (
              <div className="text-xs text-muted-foreground p-2.5 bg-secondary/50 rounded-lg border border-border">
                To use Groq LLM (e.g. Llama 3.3 70B), add <code className="text-primary font-mono">GROQ_API_KEY=gsk_...</code> to your <code className="font-mono">.env.local</code> file and restart LinkMind.
              </div>
            )}
          </div>
        </div>
      </div>

      {/* Autonomous WhatsApp Linked Device Listener */}
      <div className="p-6 rounded-2xl border border-primary/30 bg-card space-y-5 shadow-sm">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl bg-emerald-500/10 text-emerald-500">
              <Sparkles className="h-6 w-6" />
            </div>
            <div>
              <h3 className="font-bold text-base text-foreground flex flex-wrap items-center gap-2">
                <span>Autonomous WhatsApp Auto-Sync (Zero-Touch)</span>
                <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-primary/10 text-primary">
                  100% Automatic
                </span>
              </h3>
              <p className="text-xs text-muted-foreground mt-0.5">
                Link your WhatsApp once via QR code. Whenever your brother (or watched chats) sends a link, LinkMind classifies and saves it to Notion automatically—no manual sharing needed.
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            {waAuto?.status === "connected" ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                <Wifi className="h-3.5 w-3.5" />
                Connected{waAuto.phoneNumber ? ` (+${waAuto.phoneNumber})` : ""}
              </span>
            ) : waAuto?.status === "qr" ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300">
                <QrCode className="h-3.5 w-3.5" />
                Scan QR Code
              </span>
            ) : waAuto?.status === "connecting" ? (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-semibold bg-secondary text-foreground">
                <RefreshCw className="h-3.5 w-3.5 animate-spin" />
                Connecting...
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-secondary text-muted-foreground">
                <WifiOff className="h-3.5 w-3.5" />
                Disconnected
              </span>
            )}
          </div>
        </div>

        {/* Connect / QR Pairing Area */}
        {waAuto?.status === "qr" && waAuto.qrDataUrl && (
          <div className="p-5 rounded-xl bg-secondary/40 border border-border flex flex-col sm:flex-row items-center gap-6">
            <div className="p-3 bg-white rounded-xl shadow-sm shrink-0">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={waAuto.qrDataUrl}
                alt="WhatsApp Link QR Code"
                className="w-48 h-48"
              />
            </div>
            <div className="space-y-2 text-xs text-muted-foreground">
              <p className="font-semibold text-sm text-foreground">
                Scan with your phone to link WhatsApp
              </p>
              <ol className="list-decimal list-inside space-y-1">
                <li>Open <strong>WhatsApp</strong> on your iPhone or Android.</li>
                <li>Go to <strong>Settings &rarr; Linked Devices</strong> (or Menu &rarr; Linked Devices).</li>
                <li>Tap <strong>Link a Device</strong> and point your camera at this QR code.</li>
              </ol>
              <p className="text-[11px] text-muted-foreground pt-1">
                Your session stays local in <code className="font-mono">.whatsapp_auth/</code> and never leaves your Mac.
              </p>
            </div>
          </div>
        )}

        {waAuto?.lastError && waAuto.status !== "connected" && (
          <div className="text-xs text-amber-600 dark:text-amber-400 p-2.5 rounded-lg bg-amber-500/10 border border-amber-500/20">
            {waAuto.lastError}
          </div>
        )}

        {/* Controls */}
        <div className="flex flex-wrap items-center gap-2">
          {waAuto?.status !== "connected" && waAuto?.status !== "qr" && waAuto?.status !== "connecting" ? (
            <button
              onClick={() => handleWaAction("connect")}
              disabled={waBusy}
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 transition-opacity disabled:opacity-50 flex items-center gap-2"
            >
              <QrCode className="h-4 w-4" />
              <span>{waAuto?.hasSavedSession ? "Reconnect WhatsApp" : "Connect WhatsApp (QR)"}</span>
            </button>
          ) : (
            <button
              onClick={() => handleWaAction("disconnect")}
              disabled={waBusy}
              className="px-3.5 py-2 rounded-lg border border-border bg-card hover:bg-secondary text-xs font-medium text-foreground transition-colors disabled:opacity-50"
            >
              Pause Listener
            </button>
          )}

          {(waAuto?.hasSavedSession || waAuto?.status === "connected") && (
            <button
              onClick={() => handleWaAction("logout")}
              disabled={waBusy}
              className="px-3.5 py-2 rounded-lg border border-destructive/30 text-destructive hover:bg-destructive/10 text-xs font-medium transition-colors disabled:opacity-50 flex items-center gap-1.5"
            >
              <Trash2 className="h-3.5 w-3.5" />
              <span>Unlink Device</span>
            </button>
          )}
        </div>

        {/* Watched Contacts / Groups Filter */}
        <div className="p-4 rounded-xl bg-secondary/30 border border-border space-y-3">
          <div>
            <span className="font-semibold text-xs text-foreground block">
              Who should LinkMind auto-save links from?
            </span>
            <span className="text-[11px] text-muted-foreground">
              Add your brother&apos;s phone number (e.g. <code className="font-mono">919876543210</code>) or exact contact/group name so only his links are saved—keeping spam groups out of Notion.
            </span>
          </div>

          <div className="flex items-center gap-2">
            <input
              type="text"
              value={newFilter}
              onChange={(e) => setNewFilter(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addFilter()}
              placeholder="Phone number (with country code) or contact/group name..."
              className="flex-1 px-3 py-2 bg-card border border-border rounded-lg text-xs text-foreground placeholder:text-muted-foreground focus:outline-none focus:ring-2 focus:ring-primary/40"
            />
            <button
              onClick={addFilter}
              disabled={!newFilter.trim() || waBusy}
              className="px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-semibold hover:opacity-95 disabled:opacity-50 flex items-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Add</span>
            </button>
          </div>

          {waAuto && waAuto.config.watchedFilters.length > 0 && (
            <div className="flex flex-wrap gap-2">
              {waAuto.config.watchedFilters.map((filter) => (
                <span
                  key={filter}
                  className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-card border border-border text-foreground"
                >
                  <span>{filter}</span>
                  <button
                    onClick={() => removeFilter(filter)}
                    className="text-muted-foreground hover:text-destructive"
                    title="Remove filter"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </span>
              ))}
            </div>
          )}

          <div className="flex flex-wrap gap-5 pt-1 text-xs">
            <label className="inline-flex items-center gap-2 cursor-pointer text-foreground">
              <input
                type="checkbox"
                checked={waAuto?.config.watchSelf ?? true}
                onChange={(e) =>
                  handleWaAction("updateConfig", { watchSelf: e.target.checked })
                }
                className="rounded border-border"
              />
              <span>Auto-save from &quot;Message Yourself&quot; chat</span>
            </label>

            <label className="inline-flex items-center gap-2 cursor-pointer text-muted-foreground">
              <input
                type="checkbox"
                checked={waAuto?.config.watchAll ?? false}
                onChange={(e) =>
                  handleWaAction("updateConfig", { watchAll: e.target.checked })
                }
                className="rounded border-border"
              />
              <span>Watch ALL chats (not recommended if in busy groups)</span>
            </label>
          </div>
        </div>

        {/* Recent Auto-Synced Feed */}
        {waAuto && waAuto.recentEvents.length > 0 && (
          <div className="space-y-2">
            <span className="text-xs font-semibold text-foreground block">
              Recent Auto-Synced Links (This Session)
            </span>
            <div className="space-y-1.5 max-h-48 overflow-y-auto">
              {waAuto.recentEvents.map((ev) => (
                <div
                  key={ev.id}
                  className="flex items-center justify-between gap-3 px-3 py-2 rounded-lg bg-secondary/30 border border-border text-xs"
                >
                  <div className="min-w-0">
                    <div className="font-medium text-foreground truncate">
                      {ev.title || ev.url}
                    </div>
                    <div className="text-[11px] text-muted-foreground truncate">
                      From {ev.senderName} {ev.topic ? `• ${ev.topic}` : ""}
                    </div>
                  </div>
                  <span
                    className={`shrink-0 px-2 py-0.5 rounded text-[10px] font-semibold ${
                      ev.status === "saved"
                        ? "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300"
                        : ev.status === "duplicate"
                        ? "bg-secondary text-muted-foreground"
                        : "bg-destructive/10 text-destructive"
                    }`}
                  >
                    {ev.status === "saved"
                      ? "Saved to Notion"
                      : ev.status === "duplicate"
                      ? "Already Saved"
                      : "Failed"}
                  </span>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>

      {/* 1-Tap Mobile Share Sheet (iOS / Android) */}
      <div className="p-6 rounded-2xl border border-border bg-card space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-primary/10 text-primary">
            <Share2 className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-bold text-base text-foreground flex items-center gap-2">
              <span>1-Tap Phone Share Sheet (iOS Shortcuts & Android)</span>
              <span className="px-2 py-0.5 rounded text-[11px] font-semibold bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-300">
                100% Free • Recommended
              </span>
            </h3>
            <p className="text-xs text-muted-foreground">
              Long-press any link in your personal WhatsApp chat & tap &quot;Share &rarr; Save to LinkMind&quot; to auto-classify and save into Notion without opening any site.
            </p>
          </div>
        </div>

        <div className="space-y-3 text-xs text-muted-foreground leading-relaxed">
          <div className="space-y-1">
            <span className="font-semibold text-foreground">Ingest Webhook Endpoint:</span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={shareEndpoint}
                className="flex-1 px-3 py-2 bg-secondary/50 border border-border rounded-lg font-mono text-[11px] text-foreground"
              />
              <button
                onClick={copyShareEndpoint}
                className="px-3 py-2 rounded-lg border border-border bg-card hover:bg-secondary text-foreground flex items-center gap-1.5 transition-colors"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{copiedShortcut ? "Copied" : "Copy"}</span>
              </button>
            </div>
            <p className="text-[11px] text-muted-foreground">
              Use your public <code className="font-mono text-primary">https://</code> address here. It works on any Wi-Fi or mobile data, even with your laptop off. An address like <code className="font-mono">192.168.x.x</code> stops working when your laptop&apos;s address changes.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
            <div className="p-4 rounded-xl bg-secondary/30 border border-border space-y-2">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <Smartphone className="h-4 w-4 text-primary" />
                iOS (iPhone) Setup:
              </span>
              <ol className="list-decimal list-inside space-y-1 pl-1 text-[11px]">
                <li>Open built-in <strong>Shortcuts</strong> app &rarr; tap <strong>+</strong>.</li>
                <li>Rename to <strong>Save to LinkMind</strong>.</li>
                <li>Tap <strong>(i)</strong> &rarr; turn on <strong>Show in Share Sheet</strong> (accept URLs &amp; Text).</li>
                <li>Add action <strong>Get Contents of URL</strong>:
                  <ul className="list-disc list-inside pl-3 pt-0.5 space-y-0.5 text-muted-foreground">
                    <li>URL: your endpoint above</li>
                    <li>Method: <code className="font-mono text-foreground font-semibold">POST</code></li>
                    <li>Headers: <code className="font-mono text-foreground">Content-Type: application/json</code></li>
                    <li>Body JSON: <code className="font-mono text-foreground font-semibold">{`{"url": Shortcut Input, "sourceOverride": "WhatsApp"}`}</code></li>
                  </ul>
                </li>
                <li>Add action <strong>Get Dictionary Value</strong> for <code className="font-mono text-foreground">message</code>, then <strong>Show Notification</strong> with that value, so you see whether it really saved.</li>
              </ol>
            </div>

            <div className="p-4 rounded-xl bg-secondary/30 border border-border space-y-2">
              <span className="font-semibold text-foreground flex items-center gap-1.5">
                <Smartphone className="h-4 w-4 text-emerald-500" />
                Android Setup:
              </span>
              <ol className="list-decimal list-inside space-y-1 pl-1 text-[11px]">
                <li>Install <strong>HTTP Shortcuts</strong> from Play Store (free/open-source).</li>
                <li>Create new shortcut &rarr; Name: <strong>Save to LinkMind</strong>.</li>
                <li>Method: <code className="font-mono text-foreground font-semibold">POST</code> &bull; URL: your endpoint above.</li>
                <li>Headers: <code className="font-mono text-foreground">Content-Type: application/json</code>.</li>
                <li>Body: <code className="font-mono text-foreground font-semibold">{`{"url": "{shortcut_input}", "sourceOverride": "WhatsApp"}`}</code>.</li>
                <li>Enable <strong>Accept Shared Content (Text/URL)</strong> under Share settings.</li>
                <li>Set response action to <strong>Show Toast: &quot;Saved to Notion! ✅&quot;</strong>.</li>
              </ol>
            </div>
          </div>
        </div>
      </div>

      {/* WhatsApp Cloud API Architecture & Setup Guide */}
      <div className="p-6 rounded-2xl border border-border bg-card space-y-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-emerald-500/10 text-emerald-500">
            <MessageSquare className="h-6 w-6" />
          </div>
          <div>
            <h3 className="font-bold text-base text-foreground">
              WhatsApp Business Cloud API Architecture (Phase 3 Ready)
            </h3>
            <p className="text-xs text-muted-foreground">
              Built on Meta's official Graph API. Compliant, safe, with webhook deduplication.
            </p>
          </div>
        </div>

        <div className="space-y-3 text-xs text-muted-foreground leading-relaxed">
          <p>
            When you're ready to send links from your phone via WhatsApp directly into LinkMind, configure the official webhook with Meta Developers:
          </p>

          <div className="space-y-1">
            <span className="font-semibold text-foreground">Your Webhook Callback URL:</span>
            <div className="flex items-center gap-2">
              <input
                type="text"
                readOnly
                value={webhookUrl}
                className="flex-1 px-3 py-2 bg-secondary/50 border border-border rounded-lg font-mono text-[11px] text-foreground"
              />
              <button
                onClick={copyWebhookUrl}
                className="px-3 py-2 rounded-lg border border-border bg-card hover:bg-secondary text-foreground flex items-center gap-1.5 transition-colors"
              >
                <Copy className="h-3.5 w-3.5" />
                <span>{copied ? "Copied" : "Copy"}</span>
              </button>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-secondary/30 border border-border space-y-2">
            <span className="font-semibold text-foreground block">Steps to Connect Meta WhatsApp:</span>
            <ol className="list-decimal list-inside space-y-1 pl-1">
              <li>Create a Meta Developer app with the <strong>WhatsApp</strong> product enabled.</li>
              <li>Set <code className="font-mono text-primary">WHATSAPP_VERIFY_TOKEN</code> in your <code className="font-mono">.env.local</code>.</li>
              <li>In the Meta Developer Portal, paste the Webhook Callback URL and your Verify Token.</li>
              <li>Subscribe to the <code className="font-mono text-primary">messages</code> webhook field.</li>
              <li>(Optional) Add <code className="font-mono text-primary">WHATSAPP_ALLOWED_NUMBERS=+1234567890</code> to restrict ingest to yourself and your brother.</li>
            </ol>
          </div>
        </div>
      </div>
    </div>
  );
}
