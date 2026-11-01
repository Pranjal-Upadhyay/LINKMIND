"use client";

import { useEffect, useState } from "react";
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  ExternalLink,
  Inbox as InboxIcon,
  Loader2,
  RefreshCw,
  RotateCcw,
  ShieldAlert,
  Trash2,
} from "lucide-react";
import { formatRelativeTime } from "@/lib/utils";
import { ProcessingJob } from "@/lib/storage/inbox-store";

export default function InboxPage() {
  const [jobs, setJobs] = useState<ProcessingJob[]>([]);
  const [loading, setLoading] = useState(true);

  const fetchJobs = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/inbox");
      if (res.ok) {
        const data = await res.json();
        setJobs(data.jobs || []);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchJobs();
    const interval = setInterval(fetchJobs, 10000); // 10s poll for job updates
    return () => clearInterval(interval);
  }, []);

  const handleDelete = async (id: string) => {
    try {
      const res = await fetch(`/api/inbox?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        setJobs((prev) => prev.filter((j) => j.id !== id));
      }
    } catch (err: any) {
      alert(`Failed to delete: ${err.message}`);
    }
  };

  const handleRetry = async (job: ProcessingJob) => {
    try {
      await fetch("/api/process", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: job.url, userNotes: job.userNotes }),
      });
      fetchJobs();
    } catch (err: any) {
      alert(`Retry failed: ${err.message}`);
    }
  };

  const getStatusIcon = (status: string) => {
    switch (status) {
      case "Completed":
        return <CheckCircle2 className="h-4 w-4 text-emerald-500" />;
      case "Processing":
        return <Loader2 className="h-4 w-4 text-primary animate-spin" />;
      case "Needs Review":
        return <ShieldAlert className="h-4 w-4 text-amber-500" />;
      case "Failed":
        return <AlertCircle className="h-4 w-4 text-destructive" />;
      default:
        return <Clock className="h-4 w-4 text-muted-foreground" />;
    }
  };

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <InboxIcon className="h-6 w-6 text-primary" />
            <span>Processing Inbox</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Real-time feed of submitted links and their pipeline execution status
          </p>
        </div>

        <button
          onClick={fetchJobs}
          disabled={loading}
          className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors self-start sm:self-auto"
          title="Refresh Inbox"
        >
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
        </button>
      </div>

      {loading && jobs.length === 0 ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <div className="text-sm text-muted-foreground">Loading submitted jobs...</div>
        </div>
      ) : jobs.length === 0 ? (
        <div className="p-16 text-center border border-dashed border-border rounded-2xl bg-card/40 space-y-3">
          <InboxIcon className="h-10 w-10 mx-auto text-muted-foreground/60" />
          <div className="text-base font-semibold text-foreground">Inbox is empty</div>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Submit a link using the "Add New Link" button or paste one into the Dashboard to see real-time pipeline execution here.
          </p>
        </div>
      ) : (
        <div className="space-y-3">
          {jobs.map((job) => (
            <div
              key={job.id}
              className="rounded-xl border border-border bg-card p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-sm"
            >
              <div className="flex items-start gap-3 flex-1 min-w-0">
                <div className="mt-0.5">{getStatusIcon(job.status)}</div>
                <div className="space-y-1 min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <span className="font-semibold text-sm text-foreground truncate">
                      {job.result?.classification?.title || job.url}
                    </span>
                    <span className="text-[11px] px-2 py-0.2 rounded-full border border-border bg-secondary text-secondary-foreground font-mono">
                      {job.status}
                    </span>
                  </div>

                  <div className="text-xs text-muted-foreground truncate font-mono">
                    {job.url}
                  </div>

                  {job.progressStep && (
                    <div className="text-xs text-muted-foreground/90">
                      {job.progressStep}
                    </div>
                  )}

                  {job.error && (
                    <div className="text-xs text-destructive font-medium">
                      Error: {job.error}
                    </div>
                  )}
                </div>
              </div>

              {/* Status and Action Buttons */}
              <div className="flex items-center gap-3 shrink-0 text-xs text-muted-foreground border-t sm:border-t-0 pt-2 sm:pt-0">
                <span>{formatRelativeTime(job.createdAt)}</span>

                {job.status === "Failed" && (
                  <button
                    onClick={() => handleRetry(job)}
                    className="p-1.5 rounded-lg border border-border hover:bg-secondary text-foreground transition-colors flex items-center gap-1"
                    title="Retry Pipeline"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    <span>Retry</span>
                  </button>
                )}

                {job.result?.notionRecord?.notionUrl && (
                  <a
                    href={job.result.notionRecord.notionUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-1.5 rounded-lg border border-border hover:bg-secondary text-foreground transition-colors flex items-center gap-1"
                    title="Open in Notion"
                  >
                    <ExternalLink className="h-3.5 w-3.5" />
                    <span>Notion</span>
                  </a>
                )}

                <button
                  onClick={() => handleDelete(job.id)}
                  className="p-1.5 text-muted-foreground hover:text-destructive transition-colors"
                  title="Remove from Inbox"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
