"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import { useSearchParams } from "next/navigation";
import {
  ExternalLink,
  Filter,
  Grid,
  List,
  Loader2,
  RefreshCw,
  Search,
  Trash2,
  X,
} from "lucide-react";
import { NotionLinkRecord, ContentType, Relevance, Status, Source } from "@/lib/notion/types";
import { LinkCard } from "@/components/LinkCard";
import { LinkDetailModal } from "@/components/LinkDetailModal";
import { ContentTypeIcon, SourceBadge } from "@/components/ContentTypeIcon";
import { RelevanceBadge, StatusBadge } from "@/components/StatusBadge";
import { formatDate } from "@/lib/utils";

function LinksContent() {
  const searchParams = useSearchParams();
  const initialTopic = searchParams.get("topic") || "";

  const [records, setRecords] = useState<NotionLinkRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [viewMode, setViewMode] = useState<"grid" | "table">("grid");
  const [selectedLink, setSelectedLink] = useState<NotionLinkRecord | null>(null);

  // Filter & Search states
  const [search, setSearch] = useState("");
  const [selectedTopic, setSelectedTopic] = useState(initialTopic);
  const [selectedContentType, setSelectedContentType] = useState<string>("");
  const [selectedRelevance, setSelectedRelevance] = useState<string>(
    searchParams.get("relevance") || ""
  );
  const [selectedStatus, setSelectedStatus] = useState<string>(searchParams.get("status") || "");
  const [selectedSource, setSelectedSource] = useState<string>("");
  const [sortBy, setSortBy] = useState("dateAdded");
  const [sortOrder, setSortOrder] = useState<"descending" | "ascending">("descending");

  // Dynamic filter options from Notion
  const [availableTopics, setAvailableTopics] = useState<string[]>([]);
  const [nextCursor, setNextCursor] = useState<string | null>(null);
  const [hasMore, setHasMore] = useState(false);
  const [loadingMore, setLoadingMore] = useState(false);
  const latestRequest = useRef(0);

  const fetchTopicsList = async () => {
    try {
      const res = await fetch("/api/topics");
      if (res.ok) {
        const data = await res.json();
        setAvailableTopics((data.topics || []).map((t: any) => t.name));
      }
    } catch {
      // Ignore
    }
  };

  const fetchLinks = async (cursor?: string) => {
    // Filters can change while a page is loading, so ignore answers to older requests
    const request = ++latestRequest.current;
    const setBusy = cursor ? setLoadingMore : setLoading;
    try {
      setBusy(true);
      const params = new URLSearchParams();
      if (search) params.set("search", search);
      if (selectedTopic) params.set("topic", selectedTopic);
      if (selectedContentType) params.set("contentType", selectedContentType);
      if (selectedRelevance) params.set("relevance", selectedRelevance);
      if (selectedStatus) params.set("status", selectedStatus);
      if (selectedSource) params.set("source", selectedSource);
      params.set("sortBy", sortBy);
      params.set("sortOrder", sortOrder);
      if (cursor) params.set("cursor", cursor);

      const res = await fetch(`/api/links?${params.toString()}`);
      if (!res.ok) throw new Error("Failed to fetch links.");

      const data = await res.json();
      if (request !== latestRequest.current) return;
      setRecords((prev) => {
        if (!cursor) return data.records || [];
        const shown = new Set(prev.map((r) => r.id));
        return [...prev, ...(data.records || []).filter((r: NotionLinkRecord) => !shown.has(r.id))];
      });
      setNextCursor(data.nextCursor);
      setHasMore(data.hasMore);
    } catch (err: any) {
      console.error(err);
    } finally {
      if (request === latestRequest.current) {
        setLoading(false);
        setLoadingMore(false);
      }
    }
  };

  useEffect(() => {
    fetchTopicsList();
  }, []);

  useEffect(() => {
    fetchLinks();
  }, [
    search,
    selectedTopic,
    selectedContentType,
    selectedRelevance,
    selectedStatus,
    selectedSource,
    sortBy,
    sortOrder,
  ]);

  const handleArchive = async (id: string) => {
    if (!confirm("Are you sure you want to archive this resource?")) return;
    try {
      const res = await fetch(`/api/links/${id}`, { method: "DELETE" });
      if (res.ok) {
        setRecords((prev) => prev.filter((r) => r.id !== id));
      }
    } catch (err: any) {
      alert(`Failed to archive: ${err.message}`);
    }
  };

  const clearFilters = () => {
    setSearch("");
    setSelectedTopic("");
    setSelectedContentType("");
    setSelectedRelevance("");
    setSelectedStatus("");
    setSelectedSource("");
  };

  const hasActiveFilters = Boolean(
    search ||
      selectedTopic ||
      selectedContentType ||
      selectedRelevance ||
      selectedStatus ||
      selectedSource
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground">All Saved Links</h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Knowledge base synchronized directly with your Notion database
          </p>
        </div>

        {/* View Toggle & Refresh */}
        <div className="flex items-center gap-2 self-start sm:self-auto">
          <div className="flex items-center rounded-lg border border-border p-1 bg-card">
            <button
              onClick={() => setViewMode("grid")}
              aria-label="Grid View"
              className={`p-1.5 rounded-md text-xs font-medium transition-colors ${
                viewMode === "grid"
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <Grid className="h-4 w-4" />
            </button>
            <button
              onClick={() => setViewMode("table")}
              aria-label="Table View"
              className={`p-1.5 rounded-md text-xs font-medium transition-colors ${
                viewMode === "table"
                  ? "bg-secondary text-foreground"
                  : "text-muted-foreground hover:text-foreground"
              }`}
            >
              <List className="h-4 w-4" />
            </button>
          </div>

          <button
            onClick={() => fetchLinks()}
            disabled={loading}
            className="p-2 rounded-lg border border-border bg-card text-muted-foreground hover:text-foreground hover:bg-secondary transition-colors"
            title="Refresh"
          >
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </button>
        </div>
      </div>

      {/* Search & Filter Toolbar */}
      <div className="space-y-3 bg-card border border-border p-4 rounded-xl shadow-sm">
        <div className="flex flex-col md:flex-row gap-3">
          {/* Search Box */}
          <div className="relative flex-1">
            <Search className="h-4 w-4 absolute left-3.5 top-3 text-muted-foreground" />
            <input
              type="text"
              placeholder="Search by title, summary, topic, or subtopic..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-4 py-2 text-sm bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20 focus:border-primary"
            />
            {search && (
              <button
                onClick={() => setSearch("")}
                className="absolute right-3 top-2.5 text-muted-foreground hover:text-foreground"
              >
                <X className="h-4 w-4" />
              </button>
            )}
          </div>

          {/* Sort selector */}
          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-3 py-2 text-xs bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
            >
              <option value="dateAdded">Sort by Date</option>
              <option value="name">Sort by Name</option>
              <option value="aiConfidence">Sort by Confidence</option>
            </select>
            <button
              onClick={() =>
                setSortOrder(sortOrder === "descending" ? "ascending" : "descending")
              }
              className="px-2.5 py-2 text-xs bg-background border border-border rounded-lg hover:bg-secondary transition-colors font-mono"
              title="Toggle sort direction"
            >
              {sortOrder === "descending" ? "↓ Desc" : "↑ Asc"}
            </button>
          </div>
        </div>

        {/* Filters Row */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-border">
          <span className="text-xs text-muted-foreground font-medium flex items-center gap-1.5 mr-1">
            <Filter className="h-3 w-3" />
            <span>Filters:</span>
          </span>

          {/* Topic filter */}
          <select
            value={selectedTopic}
            onChange={(e) => setSelectedTopic(e.target.value)}
            className="px-2.5 py-1 text-xs bg-background border border-border rounded-md focus:outline-none"
          >
            <option value="">All Topics</option>
            {availableTopics.map((t) => (
              <option key={t} value={t}>
                {t}
              </option>
            ))}
          </select>

          {/* Content Type filter */}
          <select
            value={selectedContentType}
            onChange={(e) => setSelectedContentType(e.target.value)}
            className="px-2.5 py-1 text-xs bg-background border border-border rounded-md focus:outline-none"
          >
            <option value="">All Content Types</option>
            <option value="GitHub Repository">GitHub Repository</option>
            <option value="Article">Article</option>
            <option value="Tutorial">Tutorial</option>
            <option value="Documentation">Documentation</option>
            <option value="Tool">Tool</option>
            <option value="Video">Video</option>
            <option value="Social Media Post">Social Media Post</option>
            <option value="Research Paper">Research Paper</option>
            <option value="Other">Other</option>
          </select>

          {/* Relevance filter */}
          <select
            value={selectedRelevance}
            onChange={(e) => setSelectedRelevance(e.target.value)}
            className="px-2.5 py-1 text-xs bg-background border border-border rounded-md focus:outline-none"
          >
            <option value="">All Relevance</option>
            <option value="High">High</option>
            <option value="Medium">Medium</option>
            <option value="Low">Low</option>
          </select>

          {/* Status filter */}
          <select
            value={selectedStatus}
            onChange={(e) => setSelectedStatus(e.target.value)}
            className="px-2.5 py-1 text-xs bg-background border border-border rounded-md focus:outline-none"
          >
            <option value="">All Statuses</option>
            <option value="New">New</option>
            <option value="Review Required">Review Required</option>
            <option value="Read">Read</option>
            <option value="Archived">Archived</option>
          </select>

          {/* Source filter */}
          <select
            value={selectedSource}
            onChange={(e) => setSelectedSource(e.target.value)}
            className="px-2.5 py-1 text-xs bg-background border border-border rounded-md focus:outline-none"
          >
            <option value="">All Sources</option>
            <option value="WhatsApp">WhatsApp</option>
            <option value="GitHub">GitHub</option>
            <option value="YouTube">YouTube</option>
            <option value="X / Twitter">X / Twitter</option>
            <option value="Website">Website</option>
            <option value="Other">Other</option>
          </select>

          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="text-xs text-primary hover:underline font-medium ml-auto flex items-center gap-1"
            >
              <X className="h-3 w-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {/* Main Content Area */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <div className="text-sm text-muted-foreground">Fetching records from Notion...</div>
        </div>
      ) : records.length === 0 ? (
        <div className="p-16 text-center border border-dashed border-border rounded-2xl bg-card/40 space-y-3">
          <div className="text-base font-semibold text-foreground">No resources found</div>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            {hasActiveFilters
              ? "Try broadening your search query or clearing applied filters."
              : "No links have been saved yet. Click 'Add New Link' above to get started!"}
          </p>
          {hasActiveFilters && (
            <button
              onClick={clearFilters}
              className="px-4 py-2 text-xs font-medium rounded-lg bg-secondary text-secondary-foreground hover:bg-secondary/80"
            >
              Clear Filters
            </button>
          )}
        </div>
      ) : viewMode === "grid" ? (
        /* Grid / Card View */
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {records.map((link) => (
            <LinkCard
              key={link.id}
              link={link}
              onArchive={handleArchive}
              onSelect={setSelectedLink}
            />
          ))}
        </div>
      ) : (
        /* Table View */
        <div className="rounded-xl border border-border bg-card overflow-hidden shadow-sm">
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-border bg-secondary/50 text-muted-foreground uppercase tracking-wider text-[11px] font-semibold">
                  <th className="p-3">Resource</th>
                  <th className="p-3">Content Type</th>
                  <th className="p-3">Topic</th>
                  <th className="p-3">Relevance</th>
                  <th className="p-3">Status</th>
                  <th className="p-3">Source</th>
                  <th className="p-3">Date</th>
                  <th className="p-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {records.map((r) => (
                  <tr
                    key={r.id}
                    onClick={() => setSelectedLink(r)}
                    className="hover:bg-secondary/50 hover:shadow-sm transition-all cursor-pointer"
                  >
                    <td className="p-3 max-w-xs">
                      <span className="font-medium text-foreground hover:text-primary transition-colors line-clamp-1 block">
                        {r.name}
                      </span>
                      <div className="text-[11px] text-muted-foreground line-clamp-1 mt-0.5">
                        {r.summary || r.url}
                      </div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <div className="flex items-center gap-1.5">
                        <ContentTypeIcon type={r.contentType} className="h-3.5 w-3.5 text-muted-foreground" />
                        <span>{r.contentType}</span>
                      </div>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <span className="px-2 py-0.5 rounded bg-secondary text-secondary-foreground font-medium">
                        {r.topic}
                      </span>
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <RelevanceBadge relevance={r.relevance} />
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <StatusBadge status={r.status} />
                    </td>
                    <td className="p-3 whitespace-nowrap">
                      <SourceBadge source={r.source} />
                    </td>
                    <td className="p-3 whitespace-nowrap text-muted-foreground">
                      {formatDate(r.dateAdded)}
                    </td>
                    <td className="p-3 whitespace-nowrap text-right" onClick={(e) => e.stopPropagation()}>
                      <div className="flex items-center justify-end gap-2">
                        {r.notionUrl && (
                          <a
                            href={r.notionUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="p-1 hover:text-foreground text-muted-foreground transition-colors"
                            title="Open in Notion"
                          >
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <button
                          onClick={() => handleArchive(r.id)}
                          className="p-1 hover:text-destructive text-muted-foreground transition-colors"
                          title="Archive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {!loading && records.length > 0 && (
        <div className="flex flex-col items-center gap-2 pt-2">
          <div className="text-xs text-muted-foreground" aria-live="polite">
            {hasMore ? `Showing the first ${records.length} links` : `All ${records.length} links shown`}
          </div>
          {hasMore && (
            <button
              onClick={() => nextCursor && fetchLinks(nextCursor)}
              disabled={loadingMore}
              className="px-4 py-2 text-xs font-medium rounded-lg border border-border bg-card text-foreground hover:bg-secondary transition-colors flex items-center gap-2 disabled:opacity-60"
            >
              {loadingMore && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{loadingMore ? "Loading..." : "Load more"}</span>
            </button>
          )}
        </div>
      )}

      {/* Expanded Link Detail Popup */}
      <LinkDetailModal
        link={selectedLink}
        onClose={() => setSelectedLink(null)}
        onArchive={handleArchive}
      />
    </div>
  );
}

export default function LinksPage() {
  return (
    <Suspense
      fallback={
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <div className="text-sm text-muted-foreground">Loading links...</div>
        </div>
      }
    >
      <LinksContent />
    </Suspense>
  );
}
