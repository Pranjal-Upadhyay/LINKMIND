"use client";

import { useEffect, useRef, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Edit3,
  ExternalLink,
  Loader2,
  RefreshCw,
  ShieldAlert,
  Sparkles,
  ThumbsDown,
  ThumbsUp,
  X,
} from "lucide-react";
import { NotionLinkRecord } from "@/lib/notion/types";
import { ContentTypeIcon, SourceBadge } from "@/components/ContentTypeIcon";
import { RelevanceBadge, StatusBadge } from "@/components/StatusBadge";
import type { AutoReviewResult } from "@/lib/review/auto-review";

export default function ReviewQueuePage() {
  const [reviewItems, setReviewItems] = useState<NotionLinkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [editItem, setEditItem] = useState<NotionLinkRecord | null>(null);
  const [editTopic, setEditTopic] = useState("");
  const [editRelevance, setEditRelevance] = useState<any>("Medium");
  const [editSummary, setEditSummary] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  // Automatic review
  const [autoRunning, setAutoRunning] = useState(false);
  const [autoTotal, setAutoTotal] = useState(0);
  const [autoLog, setAutoLog] = useState<AutoReviewResult[]>([]);
  const [autoMessage, setAutoMessage] = useState("");
  const stopRequested = useRef(false);

  const runAutoReview = async () => {
    stopRequested.current = false;
    setAutoRunning(true);
    setAutoLog([]);
    setAutoTotal(reviewItems.length);
    setAutoMessage("");
    const held: string[] = [];
    let heldInARow = 0;

    try {
      while (!stopRequested.current) {
        const res = await fetch("/api/review-queue", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ action: "auto", skip: held }),
        });
        const data = await res.json();
        if (!res.ok) throw new Error(data.error || "The review stopped.");

        const results: AutoReviewResult[] = data.results;
        const settled = new Set(results.filter((r) => r.action !== "hold").map((r) => r.id));
        for (const r of results) {
          if (r.action === "hold") held.push(r.id);
          heldInARow = r.action === "hold" ? heldInARow + 1 : 0;
        }
        setAutoLog((prev) => [...prev, ...results]);
        setReviewItems((prev) => prev.filter((r) => !settled.has(r.id)));
        window.dispatchEvent(new Event("linkmind:review-updated"));

        if (heldInARow >= 3) {
          setAutoMessage(
            "The AI has reached its limit for now. The remaining links are still in the queue, so try again later."
          );
          break;
        }
        if (results.length === 0 || data.remaining === 0) break;
      }
    } catch (err: any) {
      setAutoMessage(`${err.message} Links already reviewed are saved.`);
    } finally {
      setAutoRunning(false);
      // Notion needs a moment before its search shows the last changes
      setTimeout(() => window.dispatchEvent(new Event("linkmind:review-updated")), 4000);
    }
  };

  const fetchReviewQueue = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/review-queue");
      if (res.ok) {
        const data = await res.json();
        setReviewItems(data.reviewItems || []);
        window.dispatchEvent(new Event("linkmind:review-updated"));
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReviewQueue();
  }, []);

  const handleApprove = async (item: NotionLinkRecord) => {
    try {
      const res = await fetch("/api/review-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "approve", id: item.id }),
      });
      if (res.ok) {
        setReviewItems((prev) => prev.filter((r) => r.id !== item.id));
        window.dispatchEvent(new Event("linkmind:review-updated"));
      }
    } catch (err: any) {
      alert(`Approval failed: ${err.message}`);
    }
  };

  const handleReject = async (item: NotionLinkRecord) => {
    if (!confirm("Are you sure you want to reject and archive this resource?")) return;
    try {
      const res = await fetch("/api/review-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reject", id: item.id }),
      });
      if (res.ok) {
        setReviewItems((prev) => prev.filter((r) => r.id !== item.id));
        window.dispatchEvent(new Event("linkmind:review-updated"));
      }
    } catch (err: any) {
      alert(`Rejection failed: ${err.message}`);
    }
  };

  const openEditModal = (item: NotionLinkRecord) => {
    setEditItem(item);
    setEditTopic(item.topic);
    setEditRelevance(item.relevance);
    setEditSummary(item.summary || "");
  };

  const handleSaveEdit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!editItem) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/review-queue", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "approve",
          id: editItem.id,
          updates: {
            topic: editTopic.trim(),
            relevance: editRelevance,
            summary: editSummary.trim(),
            status: "New",
          },
        }),
      });

      if (res.ok) {
        setReviewItems((prev) => prev.filter((r) => r.id !== editItem.id));
        setEditItem(null);
        window.dispatchEvent(new Event("linkmind:review-updated"));
      }
    } catch (err: any) {
      alert(`Update failed: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <ShieldAlert className="h-6 w-6 text-amber-500" />
            <span>Review Queue</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            New links are settled when you save them. Anything the AI could not judge waits here.
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          {(autoRunning || reviewItems.length > 0) && (
            <button
              onClick={autoRunning ? () => (stopRequested.current = true) : runAutoReview}
              disabled={loading}
              className="shrink-0 whitespace-nowrap px-3 py-2 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-opacity flex items-center gap-1.5 disabled:opacity-60"
            >
              {autoRunning ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : (
                <Sparkles className="h-3.5 w-3.5" />
              )}
              <span>
                {autoRunning
                  ? "Stop reviewing"
                  : `Review ${reviewItems.length === 1 ? "it" : `all ${reviewItems.length}`} for me`}
              </span>
            </button>
          )}
          <button
            onClick={fetchReviewQueue}
            disabled={loading || autoRunning}
            className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors disabled:opacity-60"
            title="Refresh Queue"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {(autoRunning || autoLog.length > 0 || autoMessage) && (
        <section className="rounded-xl border border-border bg-card p-5 space-y-3 shadow-sm">
          <div className="text-sm font-medium text-foreground" aria-live="polite">
            {autoRunning ? "Reviewing" : "Reviewed"} {autoLog.length} of {autoTotal}:{" "}
            {autoLog.filter((r) => r.action === "keep").length} kept (
            {autoLog.filter((r) => r.action === "keep" && r.relevance === "High").length} marked
            High), {autoLog.filter((r) => r.action === "archive").length} archived
          </div>
          <div className="h-1.5 rounded-full bg-secondary overflow-hidden">
            <div
              className="h-full bg-primary transition-all"
              style={{ width: `${autoTotal ? Math.min(100, (autoLog.length / autoTotal) * 100) : 0}%` }}
            />
          </div>
          {autoMessage && <p className="text-xs text-foreground">{autoMessage}</p>}
          {autoLog.length > 0 && (
            <ul className="max-h-64 overflow-y-auto divide-y divide-border text-xs">
              {[...autoLog].reverse().map((r) => (
                <li key={r.id} className="py-2 flex items-start justify-between gap-4">
                  <div className="min-w-0">
                    <a
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-medium text-foreground hover:underline break-words"
                    >
                      {r.name}
                    </a>
                    <div className="text-muted-foreground">{r.reason}</div>
                  </div>
                  <span className="shrink-0 text-muted-foreground">
                    {r.action === "keep"
                      ? `${r.topic}, ${r.relevance}`
                      : r.action === "archive"
                      ? "Archived"
                      : "Still waiting"}
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      )}

      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <div className="text-sm text-muted-foreground">Checking review queue...</div>
        </div>
      ) : reviewItems.length === 0 ? (
        <div className="p-16 text-center border border-dashed border-border rounded-2xl bg-card/40 space-y-3">
          <CheckCircle2 className="h-10 w-10 mx-auto text-emerald-500" />
          <div className="text-base font-semibold text-foreground">Review Queue is Clear!</div>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Every saved link has been sorted in your Notion database.
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
            {reviewItems.length} {reviewItems.length === 1 ? "Item" : "Items"} Requiring Attention
          </div>

          <div className="space-y-3">
            {reviewItems.map((item) => (
              <div
                key={item.id}
                className="rounded-xl border border-amber-300 dark:border-amber-900/60 bg-card p-5 space-y-3 shadow-sm"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <ContentTypeIcon type={item.contentType} className="h-4 w-4 text-muted-foreground" />
                    <span className="text-xs font-medium text-muted-foreground">
                      {item.contentType}
                    </span>
                    <SourceBadge source={item.source} />
                  </div>
                  <div className="flex items-center gap-2">
                    {typeof item.aiConfidence === "number" && (
                      <span className="text-xs font-mono px-2 py-0.5 rounded bg-amber-100 dark:bg-amber-950 text-amber-800 dark:text-amber-300 font-semibold">
                        Confidence: {Math.round(item.aiConfidence * 100)}%
                      </span>
                    )}
                    <RelevanceBadge relevance={item.relevance} />
                  </div>
                </div>

                <div>
                  <h3 className="font-semibold text-base text-foreground leading-snug">
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="hover:underline hover:text-primary transition-colors flex items-center gap-1.5"
                    >
                      <span className="min-w-0 break-words [overflow-wrap:anywhere]">{item.name}</span>
                      <ExternalLink className="h-3.5 w-3.5 text-muted-foreground shrink-0" />
                    </a>
                  </h3>
                  <div className="text-xs text-muted-foreground break-all mt-0.5">
                    {item.url}
                  </div>
                </div>

                {item.summary && (
                  <p className="text-xs text-muted-foreground leading-relaxed bg-secondary/40 p-3 rounded-lg border border-border">
                    {item.summary}
                  </p>
                )}

                <div className="flex flex-wrap items-center justify-between gap-4 pt-2 border-t border-border">
                  <div className="flex items-center gap-2 text-xs">
                    <span className="text-muted-foreground">Proposed Topic:</span>
                    <span className="font-bold text-foreground px-2 py-0.5 rounded bg-secondary">
                      {item.topic}
                    </span>
                    {item.subtopic && (
                      <span className="text-muted-foreground">({item.subtopic})</span>
                    )}
                  </div>

                  {/* Actions */}
                  <div className="flex items-center gap-2">
                    <button
                      onClick={() => openEditModal(item)}
                      className="px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary transition-colors flex items-center gap-1.5"
                    >
                      <Edit3 className="h-3.5 w-3.5" />
                      <span>Edit & Approve</span>
                    </button>
                    <button
                      onClick={() => handleReject(item)}
                      className="px-3 py-1.5 rounded-lg border border-destructive/20 text-destructive text-xs font-medium hover:bg-destructive/10 transition-colors flex items-center gap-1.5"
                    >
                      <ThumbsDown className="h-3.5 w-3.5" />
                      <span>Reject</span>
                    </button>
                    <button
                      onClick={() => handleApprove(item)}
                      className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-colors flex items-center gap-1.5"
                    >
                      <ThumbsUp className="h-3.5 w-3.5" />
                      <span>Approve</span>
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Edit Modal */}
      {editItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-card border border-border w-full max-w-lg rounded-2xl p-6 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-border pb-3">
              <h3 className="font-semibold text-base text-foreground">Edit Classification</h3>
              <button
                onClick={() => setEditItem(null)}
                className="text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleSaveEdit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Topic Name
                </label>
                <input
                  type="text"
                  required
                  value={editTopic}
                  onChange={(e) => setEditTopic(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-background border border-border rounded-lg focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Relevance
                </label>
                <select
                  value={editRelevance}
                  onChange={(e) => setEditRelevance(e.target.value as any)}
                  className="w-full px-3 py-2 text-xs bg-background border border-border rounded-lg focus:outline-none"
                >
                  <option value="High">High</option>
                  <option value="Medium">Medium</option>
                  <option value="Low">Low</option>
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Summary
                </label>
                <textarea
                  rows={3}
                  value={editSummary}
                  onChange={(e) => setEditSummary(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-background border border-border rounded-lg focus:outline-none"
                />
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setEditItem(null)}
                  className="px-3 py-1.5 text-xs text-muted-foreground hover:bg-secondary rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 text-xs font-medium bg-primary text-primary-foreground rounded-lg hover:opacity-90"
                >
                  {isSubmitting ? "Saving..." : "Approve with Changes"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
