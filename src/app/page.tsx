"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Brain,
  Calendar,
  CheckCircle2,
  Database,
  ExternalLink,
  FolderTree,
  Loader2,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Sparkles,
  TrendingUp,
} from "lucide-react";
import { LinkCard } from "@/components/LinkCard";
import { NotionLinkRecord } from "@/lib/notion/types";

interface DashboardStats {
  totalLinks: number;
  addedToday: number;
  highRelevanceCount: number;
  pendingReviewCount: number;
  topicsCount: number;
  topics: Array<{ name: string; count: number }>;
  recentActivity: NotionLinkRecord[];
  error?: string;
}

export default function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [quickUrl, setQuickUrl] = useState("");
  const [quickProcessing, setQuickProcessing] = useState(false);
  const [quickMessage, setQuickMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  const fetchStats = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/stats");
      const data = await res.json();
      setStats(data);
    } catch (err: any) {
      console.error("Failed to load dashboard:", err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchStats();
  }, []);

  const handleQuickSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!quickUrl.trim()) return;

    setQuickProcessing(true);
    setQuickMessage(null);

    try {
      const res = await fetch("/api/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: quickUrl.trim() }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to process link.");
      }

      setQuickMessage({
        type: "success",
        text: data.data.isDuplicate
          ? "Duplicate detected! Link already exists in Notion."
          : `Saved "${data.data.classification?.title}" under topic "${data.data.classification?.topic}".`,
      });
      setQuickUrl("");
      fetchStats();
    } catch (err: any) {
      setQuickMessage({
        type: "error",
        text: err.message || "Failed to process URL.",
      });
    } finally {
      setQuickProcessing(false);
    }
  };

  return (
    <div className="space-y-8 animate-in fade-in duration-300">
      {/* Top Banner / Fast Ingest */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <span>LinkMind Dashboard</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Autonomous AI knowledge organizer synced with your Notion database
          </p>
        </div>

        <button
          onClick={fetchStats}
          disabled={loading}
          className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-medium text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors self-start md:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? "animate-spin" : ""}`} />
          <span>Refresh</span>
        </button>
      </div>

      {/* Fast Ingestion Bar */}
      <div className="rounded-2xl border border-primary/20 bg-gradient-to-r from-primary/5 via-card to-card p-5 shadow-sm">
        <form onSubmit={handleQuickSubmit} className="space-y-3">
          <div className="flex items-center gap-2 text-xs font-semibold uppercase tracking-wider text-primary">
            <Sparkles className="h-4 w-4" />
            <span>Fast Ingest — Paste Any URL to Auto-Classify</span>
          </div>

          <div className="flex flex-col sm:flex-row gap-2">
            <input
              type="url"
              required
              placeholder="Paste GitHub repo, article, tutorial, YouTube video, or X post..."
              value={quickUrl}
              onChange={(e) => setQuickUrl(e.target.value)}
              disabled={quickProcessing}
              className="flex-1 px-4 py-2.5 text-sm bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
            <button
              type="submit"
              disabled={quickProcessing || !quickUrl.trim()}
              className="px-6 py-2.5 rounded-xl bg-primary text-primary-foreground font-medium text-sm hover:opacity-90 transition-all flex items-center justify-center gap-2 disabled:opacity-50 shrink-0"
            >
              {quickProcessing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Analyzing...</span>
                </>
              ) : (
                <>
                  <Plus className="h-4 w-4" />
                  <span>Ingest Link</span>
                </>
              )}
            </button>
          </div>

          {quickMessage && (
            <div
              className={`p-3 rounded-lg text-xs font-medium flex items-center gap-2 ${
                quickMessage.type === "success"
                  ? "bg-emerald-500/10 text-emerald-600 dark:text-emerald-400 border border-emerald-500/20"
                  : "bg-destructive/10 text-destructive border border-destructive/20"
              }`}
            >
              {quickMessage.type === "success" ? (
                <CheckCircle2 className="h-4 w-4 shrink-0" />
              ) : (
                <ShieldAlert className="h-4 w-4 shrink-0" />
              )}
              <span>{quickMessage.text}</span>
            </div>
          )}
        </form>
      </div>

      {/* KPI Stats Cards */}
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4">
        {/* Total Links */}
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
            <span>Total Saved</span>
            <Database className="h-4 w-4" />
          </div>
          <div className="text-2xl font-bold text-foreground">
            {loading ? "…" : stats?.totalLinks ?? 0}
          </div>
          <div className="text-[11px] text-muted-foreground">In Notion database</div>
        </div>

        {/* Added Today */}
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
            <span>Added Today</span>
            <Calendar className="h-4 w-4" />
          </div>
          <div className="text-2xl font-bold text-foreground">
            {loading ? "…" : stats?.addedToday ?? 0}
          </div>
          <div className="text-[11px] text-muted-foreground">Past 24 hours</div>
        </div>

        {/* High Relevance */}
        <div className="rounded-xl border border-border bg-card p-4 space-y-1">
          <div className="flex items-center justify-between text-violet-600 dark:text-violet-400 text-xs font-medium">
            <span>High Relevance</span>
            <TrendingUp className="h-4 w-4" />
          </div>
          <div className="text-2xl font-bold text-foreground">
            {loading ? "…" : stats?.highRelevanceCount ?? 0}
          </div>
          <div className="text-[11px] text-muted-foreground">Key insights</div>
        </div>

        {/* Pending Review */}
        <Link
          href="/review"
          className="rounded-xl border border-border bg-card p-4 space-y-1 hover:border-amber-400 transition-colors block"
        >
          <div className="flex items-center justify-between text-amber-600 dark:text-amber-400 text-xs font-medium">
            <span>Pending Review</span>
            <ShieldAlert className="h-4 w-4" />
          </div>
          <div className="text-2xl font-bold text-foreground">
            {loading ? "…" : stats?.pendingReviewCount ?? 0}
          </div>
          <div className="text-[11px] text-muted-foreground flex items-center gap-1">
            <span>Review Queue</span>
            <ArrowRight className="h-3 w-3" />
          </div>
        </Link>

        {/* Dynamic Topics */}
        <Link
          href="/topics"
          className="rounded-xl border border-border bg-card p-4 space-y-1 hover:border-primary/50 transition-colors block"
        >
          <div className="flex items-center justify-between text-muted-foreground text-xs font-medium">
            <span>Taxonomy Topics</span>
            <FolderTree className="h-4 w-4" />
          </div>
          <div className="text-2xl font-bold text-foreground">
            {loading ? "…" : stats?.topicsCount ?? 0}
          </div>
          <div className="text-[11px] text-muted-foreground flex items-center gap-1">
            <span>Manage Topics</span>
            <ArrowRight className="h-3 w-3" />
          </div>
        </Link>
      </div>

      {/* Dynamic Topics Overview */}
      {stats?.topics && stats.topics.length > 0 && (
        <div className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="text-sm font-semibold uppercase tracking-wider text-muted-foreground">
              Dynamic Categories & Taxonomy
            </h2>
            <Link
              href="/topics"
              className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
            >
              <span>View All</span>
              <ArrowRight className="h-3 w-3" />
            </Link>
          </div>

          <div className="flex flex-wrap gap-2">
            {stats.topics.slice(0, 10).map((t) => (
              <Link
                key={t.name}
                href={`/links?topic=${encodeURIComponent(t.name)}`}
                className="inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border border-border bg-card hover:bg-secondary text-xs font-medium transition-colors"
              >
                <span className="text-foreground">{t.name}</span>
                <span className="px-1.5 py-0.2 rounded-full bg-secondary-foreground/10 text-[10px] text-muted-foreground font-mono">
                  {t.count}
                </span>
              </Link>
            ))}
          </div>
        </div>
      )}

      {/* Recent Activity */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="text-lg font-semibold text-foreground">Recent Activity</h2>
          <Link
            href="/links"
            className="text-xs text-primary font-medium hover:underline flex items-center gap-1"
          >
            <span>View All Links</span>
            <ArrowRight className="h-3 w-3" />
          </Link>
        </div>

        {loading ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {[1, 2, 3].map((i) => (
              <div
                key={i}
                className="h-44 rounded-xl border border-border bg-card/40 animate-pulse"
              />
            ))}
          </div>
        ) : stats?.recentActivity && stats.recentActivity.length > 0 ? (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
            {stats.recentActivity.map((link) => (
              <LinkCard key={link.id} link={link} />
            ))}
          </div>
        ) : (
          <div className="p-12 text-center border border-dashed border-border rounded-2xl bg-card/40 space-y-3">
            <Brain className="h-10 w-10 mx-auto text-muted-foreground/60" />
            <div className="text-sm font-medium text-foreground">No links saved yet</div>
            <p className="text-xs text-muted-foreground max-w-sm mx-auto">
              Paste your first link in the box above or use the "Add New Link" button to start your AI knowledge base.
            </p>
          </div>
        )}
      </div>
    </div>
  );
}
