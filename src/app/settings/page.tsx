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
  RefreshCw,
  Server,
  ShieldCheck,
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

export default function SettingsPage() {
  const [status, setStatus] = useState<ServiceStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [copied, setCopied] = useState(false);

  const fetchStatus = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/status");
      if (res.ok) {
        const data = await res.json();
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

  const webhookUrl = typeof window !== "undefined"
    ? `${window.location.origin}/api/webhooks/whatsapp`
    : "http://localhost:3000/api/webhooks/whatsapp";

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
