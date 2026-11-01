"use client";

import { useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  ExternalLink,
  Layers,
  Link as LinkIcon,
  Loader2,
  Sparkles,
  X,
} from "lucide-react";
import { StatusBadge, RelevanceBadge } from "./StatusBadge";
import { ContentTypeIcon } from "./ContentTypeIcon";

interface AddLinkModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSuccess?: () => void;
}

export function AddLinkModal({ isOpen, onClose, onSuccess }: AddLinkModalProps) {
  const [mode, setMode] = useState<"single" | "bulk">("single");
  const [url, setUrl] = useState("");
  const [bulkUrls, setBulkUrls] = useState("");
  const [userNotes, setUserNotes] = useState("");
  const [skipNotionInsert, setSkipNotionInsert] = useState(false);

  // Processing state
  const [isProcessing, setIsProcessing] = useState(false);
  const [currentStep, setCurrentStep] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [result, setResult] = useState<any | null>(null);
  const [bulkResults, setBulkResults] = useState<any[] | null>(null);

  if (!isOpen) return null;

  const resetState = () => {
    setUrl("");
    setBulkUrls("");
    setUserNotes("");
    setError(null);
    setResult(null);
    setBulkResults(null);
    setCurrentStep(null);
    setIsProcessing(false);
  };

  const handleClose = () => {
    resetState();
    onClose();
  };

  const handleSingleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setError(null);
    setResult(null);
    setIsProcessing(true);
    setCurrentStep("Validating URL and initializing AI pipeline...");

    try {
      const res = await fetch("/api/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          url: url.trim(),
          userNotes: userNotes.trim() || undefined,
          skipNotionInsert,
        }),
      });

      const data = await res.json();
      if (!res.ok || !data.success) {
        throw new Error(data.error || "Failed to process link.");
      }

      setResult(data.data);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || "An error occurred while processing the link.");
    } finally {
      setIsProcessing(false);
      setCurrentStep(null);
    }
  };

  const handleBulkSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const lines = bulkUrls
      .split("\n")
      .map((l) => l.trim())
      .filter((l) => l.startsWith("http://") || l.startsWith("https://"));

    if (lines.length === 0) {
      setError("Please paste at least one valid URL starting with http:// or https://");
      return;
    }

    setError(null);
    setBulkResults(null);
    setIsProcessing(true);
    setCurrentStep(`Processing ${lines.length} URLs in pipeline...`);

    try {
      const res = await fetch("/api/process/bulk", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          urls: lines,
          userNotes: userNotes.trim() || undefined,
          skipNotionInsert,
        }),
      });

      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Failed to process bulk URLs.");
      }

      setBulkResults(data.results || []);
      if (onSuccess) onSuccess();
    } catch (err: any) {
      setError(err.message || "An error occurred during bulk processing.");
    } finally {
      setIsProcessing(false);
      setCurrentStep(null);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="bg-card border border-border w-full max-w-2xl rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-border">
          <div className="flex items-center gap-2">
            <div className="p-2 rounded-lg bg-primary/10 text-primary">
              <Sparkles className="h-5 w-5" />
            </div>
            <div>
              <h2 className="text-lg font-semibold text-foreground">Add Resource to LinkMind</h2>
              <p className="text-xs text-muted-foreground">
                AI will extract content, assign dynamic topics, and save to Notion
              </p>
            </div>
          </div>
          <button
            onClick={handleClose}
            className="p-1.5 rounded-lg text-muted-foreground hover:bg-secondary hover:text-foreground transition-colors"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Mode selector tab */}
        {!result && !bulkResults && (
          <div className="flex border-b border-border px-6 pt-3 gap-4">
            <button
              onClick={() => setMode("single")}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
                mode === "single"
                  ? "border-primary text-foreground font-semibold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <LinkIcon className="h-4 w-4" />
              <span>Single Link</span>
            </button>
            <button
              onClick={() => setMode("bulk")}
              className={`pb-3 text-sm font-medium border-b-2 transition-colors flex items-center gap-2 ${
                mode === "bulk"
                  ? "border-primary text-foreground font-semibold"
                  : "border-transparent text-muted-foreground hover:text-foreground"
              }`}
            >
              <Layers className="h-4 w-4" />
              <span>Bulk URLs</span>
            </button>
          </div>
        )}

        {/* Modal Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-4">
          {error && (
            <div className="p-4 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-start gap-3">
              <AlertCircle className="h-5 w-5 shrink-0 mt-0.5" />
              <div>
                <span className="font-semibold block">Processing Error</span>
                <span>{error}</span>
              </div>
            </div>
          )}

          {/* Single Result View */}
          {result && (
            <div className="space-y-4">
              <div
                className={`p-4 rounded-xl border flex items-start gap-3 ${
                  result.isDuplicate
                    ? "bg-amber-50 dark:bg-amber-950/40 border-amber-200 dark:border-amber-800 text-amber-900 dark:text-amber-200"
                    : "bg-emerald-50 dark:bg-emerald-950/40 border-emerald-200 dark:border-emerald-800 text-emerald-900 dark:text-emerald-200"
                }`}
              >
                {result.isDuplicate ? (
                  <AlertCircle className="h-5 w-5 shrink-0 mt-0.5 text-amber-600 dark:text-amber-400" />
                ) : (
                  <CheckCircle2 className="h-5 w-5 shrink-0 mt-0.5 text-emerald-600 dark:text-emerald-400" />
                )}
                <div className="flex-1">
                  <div className="font-semibold text-sm">
                    {result.isDuplicate
                      ? "Duplicate Link Detected"
                      : "Resource Successfully Analyzed & Saved"}
                  </div>
                  <div className="text-xs opacity-90 mt-0.5">
                    {result.isDuplicate
                      ? "This URL already exists in your Notion database. No duplicate entry was created."
                      : result.needsReview
                      ? `Saved to Notion with Status: Review Required (${result.reviewReason || "check metadata"})`
                      : "Verified and saved to your Notion 'Saved Links' database."}
                  </div>
                </div>
              </div>

              {/* Classification Card */}
              <div className="p-4 rounded-xl border border-border bg-card space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-2">
                    <ContentTypeIcon type={result.classification?.contentType} className="h-5 w-5 text-primary" />
                    <span className="text-xs font-semibold text-muted-foreground uppercase tracking-wider">
                      {result.classification?.contentType}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    <RelevanceBadge relevance={result.classification?.relevance} />
                    <StatusBadge status={result.status === "Needs Review" ? "Review Required" : "New"} />
                  </div>
                </div>

                <h3 className="font-semibold text-base text-foreground leading-tight">
                  {result.classification?.title}
                </h3>

                <p className="text-xs text-muted-foreground leading-relaxed">
                  {result.classification?.summary}
                </p>

                <div className="flex flex-wrap gap-2 pt-2 border-t border-border">
                  <div className="text-xs px-2.5 py-1 rounded-md bg-secondary text-secondary-foreground font-medium">
                    Topic: <span className="font-semibold text-primary">{result.classification?.topic}</span>
                  </div>
                  {result.classification?.subtopic && (
                    <div className="text-xs px-2.5 py-1 rounded-md bg-secondary text-secondary-foreground">
                      Subtopic: {result.classification?.subtopic}
                    </div>
                  )}
                  {result.classification?.confidence && (
                    <div className="text-xs px-2.5 py-1 rounded-md bg-secondary text-secondary-foreground">
                      Confidence: {Math.round(result.classification.confidence * 100)}%
                    </div>
                  )}
                </div>

                {result.notionRecord?.notionUrl && (
                  <div className="pt-2">
                    <a
                      href={result.notionRecord.notionUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs text-primary hover:underline font-medium"
                    >
                      <span>Open in Notion</span>
                      <ExternalLink className="h-3 w-3" />
                    </a>
                  </div>
                )}
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={resetState}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80"
                >
                  Add Another Link
                </button>
                <button
                  onClick={handleClose}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:opacity-90"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {/* Bulk Results View */}
          {bulkResults && (
            <div className="space-y-4">
              <div className="p-3 bg-secondary rounded-xl text-sm font-medium text-foreground">
                Processed {bulkResults.length} URLs
              </div>
              <div className="space-y-2 max-h-72 overflow-y-auto">
                {bulkResults.map((item, idx) => (
                  <div
                    key={idx}
                    className={`p-3 rounded-lg border text-xs flex items-center justify-between gap-3 ${
                      item.success
                        ? "bg-emerald-500/5 border-emerald-500/20"
                        : "bg-destructive/5 border-destructive/20"
                    }`}
                  >
                    <div className="truncate flex-1">
                      <div className="font-medium truncate text-foreground">
                        {item.data?.classification?.title || item.url}
                      </div>
                      <div className="text-muted-foreground truncate">{item.url}</div>
                    </div>
                    {item.success ? (
                      <span className="shrink-0 px-2 py-0.5 rounded text-[11px] bg-emerald-100 dark:bg-emerald-950 text-emerald-800 dark:text-emerald-300 font-medium">
                        {item.data?.classification?.topic || "Saved"}
                      </span>
                    ) : (
                      <span className="shrink-0 px-2 py-0.5 rounded text-[11px] bg-destructive/10 text-destructive font-medium">
                        Failed
                      </span>
                    )}
                  </div>
                ))}
              </div>
              <div className="flex justify-end gap-3 pt-2">
                <button
                  onClick={resetState}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80"
                >
                  Process More
                </button>
                <button
                  onClick={handleClose}
                  className="px-4 py-2 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:opacity-90"
                >
                  Done
                </button>
              </div>
            </div>
          )}

          {/* Input Form */}
          {!result && !bulkResults && (
            <form onSubmit={mode === "single" ? handleSingleSubmit : handleBulkSubmit} className="space-y-4">
              {mode === "single" ? (
                <div>
                  <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                    Resource URL
                  </label>
                  <input
                    type="url"
                    required
                    placeholder="https://github.com/owner/repo or https://example.com/article"
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    disabled={isProcessing}
                    className="w-full px-3.5 py-2.5 text-sm bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50"
                  />
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                    URLs (One per line)
                  </label>
                  <textarea
                    required
                    rows={4}
                    placeholder="https://github.com/...&#10;https://x.com/...&#10;https://youtube.com/watch?v=..."
                    value={bulkUrls}
                    onChange={(e) => setBulkUrls(e.target.value)}
                    disabled={isProcessing}
                    className="w-full px-3.5 py-2.5 text-sm bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50 font-mono text-xs"
                  />
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-muted-foreground uppercase tracking-wider mb-1.5">
                  Optional Context or Sender Note
                </label>
                <input
                  type="text"
                  placeholder="e.g. Sent by brother for AI Agent project"
                  value={userNotes}
                  onChange={(e) => setUserNotes(e.target.value)}
                  disabled={isProcessing}
                  className="w-full px-3.5 py-2 text-sm bg-background border border-border rounded-xl focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary disabled:opacity-50"
                />
              </div>

              {/* Mode Option: Auto Save vs Preview */}
              <div className="flex items-center justify-between p-3 rounded-xl bg-secondary/50 border border-border">
                <div className="space-y-0.5">
                  <div className="text-xs font-medium text-foreground">Preview Before Saving</div>
                  <div className="text-[11px] text-muted-foreground">
                    Classifies the link without writing directly to Notion until you confirm.
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={skipNotionInsert}
                  onChange={(e) => setSkipNotionInsert(e.target.checked)}
                  disabled={isProcessing}
                  className="h-4 w-4 rounded border-border text-primary focus:ring-primary"
                />
              </div>

              {/* Progress step message */}
              {isProcessing && currentStep && (
                <div className="p-3 rounded-xl bg-primary/5 border border-primary/10 flex items-center gap-3">
                  <Loader2 className="h-4 w-4 animate-spin text-primary" />
                  <span className="text-xs font-medium text-foreground">{currentStep}</span>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-3">
                <button
                  type="button"
                  onClick={handleClose}
                  disabled={isProcessing}
                  className="px-4 py-2 text-sm font-medium rounded-lg text-muted-foreground hover:bg-secondary transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isProcessing}
                  className="px-5 py-2 text-sm font-medium rounded-lg bg-primary text-primary-foreground hover:opacity-90 transition-all flex items-center gap-2 disabled:opacity-50 shadow-sm"
                >
                  {isProcessing && <Loader2 className="h-4 w-4 animate-spin" />}
                  <span>{isProcessing ? "Processing..." : "Process with AI"}</span>
                </button>
              </div>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
