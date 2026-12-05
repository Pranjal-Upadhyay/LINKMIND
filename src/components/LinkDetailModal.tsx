"use client";

import { useEffect } from "react";
import {
  Calendar,
  Copy,
  Check,
  ExternalLink,
  FolderTree,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import { useState } from "react";
import { NotionLinkRecord } from "@/lib/notion/types";
import { ContentTypeIcon, SourceBadge } from "./ContentTypeIcon";
import { RelevanceBadge, StatusBadge } from "./StatusBadge";
import { formatDate } from "@/lib/utils";

interface LinkDetailModalProps {
  link: NotionLinkRecord | null;
  onClose: () => void;
  onArchive?: (id: string) => void;
}

export function LinkDetailModal({ link, onClose, onArchive }: LinkDetailModalProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);

  useEffect(() => {
    if (!link) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [link, onClose]);

  if (!link) return null;

  const copyUrl = () => {
    navigator.clipboard.writeText(link.url);
    setCopiedUrl(true);
    setTimeout(() => setCopiedUrl(false), 1800);
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm animate-in fade-in duration-150"
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl border border-border bg-card shadow-2xl overflow-hidden animate-in zoom-in-95 duration-150"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Top Header */}
        <div className="px-6 py-4 border-b border-border flex items-center justify-between gap-3 bg-secondary/20">
          <div className="flex items-center gap-2 text-xs font-medium text-muted-foreground">
            <ContentTypeIcon type={link.contentType} className="h-4 w-4 text-primary" />
            <span>{link.contentType}</span>
            <span>•</span>
            <SourceBadge source={link.source} />
          </div>

          <div className="flex items-center gap-2">
            <RelevanceBadge relevance={link.relevance} />
            <StatusBadge status={link.status} />
            <button
              onClick={onClose}
              className="ml-1 p-1.5 rounded-lg text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
              aria-label="Close popup"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>

        {/* Body */}
        <div className="p-6 space-y-5 max-h-[75vh] overflow-y-auto">
          {/* Title */}
          <h2 className="text-xl font-bold text-foreground leading-snug">
            {link.name}
          </h2>

          {/* Metadata Pills */}
          <div className="flex flex-wrap items-center gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-primary/10 text-primary font-semibold">
              <FolderTree className="h-3.5 w-3.5" />
              <span>{link.topic}</span>
            </span>

            {link.subtopic && (
              <span className="px-2.5 py-1 rounded-lg bg-secondary text-secondary-foreground font-medium">
                {link.subtopic}
              </span>
            )}

            {typeof link.aiConfidence === "number" && (
              <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary/60 text-muted-foreground font-mono">
                <Sparkles className="h-3 w-3 text-primary" />
                <span>{Math.round(link.aiConfidence * 100)}% confidence</span>
              </span>
            )}

            <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-lg bg-secondary/60 text-muted-foreground">
              <Calendar className="h-3 w-3" />
              <span>{formatDate(link.dateAdded)}</span>
            </span>
          </div>

          {/* Full AI Summary */}
          <div className="p-4 rounded-xl bg-secondary/30 border border-border space-y-1.5">
            <span className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground block">
              AI Summary
            </span>
            <p className="text-sm text-foreground/90 leading-relaxed whitespace-pre-line">
              {link.summary || "No summary was generated for this resource."}
            </p>
          </div>

          {/* URL Bar */}
          <div className="flex items-center gap-2 p-2.5 rounded-xl bg-secondary/40 border border-border">
            <span className="flex-1 text-xs font-mono text-muted-foreground truncate px-1">
              {link.url}
            </span>
            <button
              onClick={copyUrl}
              className="px-2.5 py-1.5 rounded-lg text-xs font-medium bg-card border border-border hover:bg-secondary text-foreground flex items-center gap-1.5 transition-colors shrink-0"
            >
              {copiedUrl ? (
                <>
                  <Check className="h-3.5 w-3.5 text-emerald-500" />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <Copy className="h-3.5 w-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Footer Actions */}
        <div className="px-6 py-4 border-t border-border bg-secondary/10 flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            {onArchive && (
              <button
                onClick={() => {
                  onArchive(link.id);
                  onClose();
                }}
                className="px-3 py-2 rounded-lg text-xs font-medium text-destructive hover:bg-destructive/10 border border-destructive/20 flex items-center gap-1.5 transition-colors"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Archive</span>
              </button>
            )}
          </div>

          <div className="flex items-center gap-2.5">
            {link.notionUrl && (
              <a
                href={link.notionUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="px-3.5 py-2 rounded-lg border border-border bg-card hover:bg-secondary text-xs font-medium text-foreground flex items-center gap-1.5 transition-colors"
              >
                <span>Open in Notion</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            )}

            <a
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="px-4 py-2 rounded-lg bg-primary text-primary-foreground hover:opacity-95 text-xs font-semibold flex items-center gap-1.5 shadow-sm transition-all"
            >
              <span>Open Actual Post</span>
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          </div>
        </div>
      </div>
    </div>
  );
}
