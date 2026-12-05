import { ExternalLink, MoreVertical, Trash2 } from "lucide-react";
import { NotionLinkRecord } from "@/lib/notion/types";
import { ContentTypeIcon, SourceBadge } from "./ContentTypeIcon";
import { RelevanceBadge, StatusBadge } from "./StatusBadge";
import { formatDate } from "@/lib/utils";

interface LinkCardProps {
  link: NotionLinkRecord;
  onArchive?: (id: string) => void;
  onEdit?: (link: NotionLinkRecord) => void;
  onSelect?: (link: NotionLinkRecord) => void;
}

export function LinkCard({ link, onArchive, onSelect }: LinkCardProps) {
  return (
    <div
      onClick={() => onSelect?.(link)}
      role={onSelect ? "button" : undefined}
      tabIndex={onSelect ? 0 : undefined}
      onKeyDown={(e) => {
        if (onSelect && (e.key === "Enter" || e.key === " ")) {
          e.preventDefault();
          onSelect(link);
        }
      }}
      className="group rounded-xl border border-border bg-card p-5 hover:border-primary/50 hover:-translate-y-1 hover:scale-[1.015] hover:shadow-lg hover:shadow-primary/5 transition-all duration-200 flex flex-col justify-between cursor-pointer"
    >
      <div className="space-y-3">
        {/* Header Badges */}
        <div className="flex items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <ContentTypeIcon type={link.contentType} className="h-4 w-4 text-muted-foreground" />
            <span className="text-xs font-medium text-muted-foreground">
              {link.contentType}
            </span>
          </div>
          <div className="flex items-center gap-1.5">
            <RelevanceBadge relevance={link.relevance} />
            <StatusBadge status={link.status} />
          </div>
        </div>

        {/* Title */}
        <h3 className="font-semibold text-base text-foreground leading-snug line-clamp-2 group-hover:text-primary transition-colors">
          {onSelect ? (
            <span>{link.name}</span>
          ) : (
            <a href={link.url} target="_blank" rel="noopener noreferrer">
              {link.name}
            </a>
          )}
        </h3>

        {/* Summary */}
        {link.summary && (
          <p className="text-xs text-muted-foreground line-clamp-3 leading-relaxed">
            {link.summary}
          </p>
        )}

        {/* Topic & Subtopic */}
        <div className="flex flex-wrap items-center gap-1.5 pt-1">
          <span className="px-2 py-0.5 rounded-md text-xs font-medium bg-secondary text-secondary-foreground">
            {link.topic}
          </span>
          {link.subtopic && (
            <span className="text-[11px] text-muted-foreground truncate max-w-[150px]">
              • {link.subtopic}
            </span>
          )}
        </div>
      </div>

      {/* Footer Info & Actions */}
      <div className="mt-4 pt-3 border-t border-border flex items-center justify-between text-xs text-muted-foreground">
        <div className="flex items-center gap-2">
          <SourceBadge source={link.source} />
          <span>{formatDate(link.dateAdded)}</span>
        </div>

        <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
          {link.notionUrl && (
            <a
              href={link.notionUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="p-1 hover:text-foreground transition-colors"
              title="Open in Notion"
            >
              <ExternalLink className="h-3.5 w-3.5" />
            </a>
          )}
          {onArchive && (
            <button
              onClick={() => onArchive(link.id)}
              className="p-1 hover:text-destructive transition-colors"
              title="Archive Link"
            >
              <Trash2 className="h-3.5 w-3.5" />
            </button>
          )}
        </div>
      </div>
    </div>
  );
}
