"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  ArrowRight,
  Edit2,
  ExternalLink,
  FolderTree,
  GitMerge,
  Loader2,
  Plus,
  RefreshCw,
  Search,
} from "lucide-react";
import { RelevanceBadge } from "@/components/StatusBadge";

interface TopicDetail {
  name: string;
  count: number;
  sampleLinks: Array<{
    id: string;
    name: string;
    url: string;
    summary: string;
    relevance: string;
  }>;
}

export default function TopicsPage() {
  const [topics, setTopics] = useState<TopicDetail[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState("");

  // Modals
  const [createModalOpen, setCreateModalOpen] = useState(false);
  const [newTopicName, setNewTopicName] = useState("");
  const [renameModalOpen, setRenameModalOpen] = useState(false);
  const [renamingTopic, setRenamingTopic] = useState<TopicDetail | null>(null);
  const [renamedName, setRenamedName] = useState("");
  const [mergeModalOpen, setMergeModalOpen] = useState(false);
  const [mergeSource, setMergeSource] = useState("");
  const [mergeTarget, setMergeTarget] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const fetchTopics = async () => {
    try {
      setLoading(true);
      const res = await fetch("/api/topics");
      if (res.ok) {
        const data = await res.json();
        setTopics(data.topics || []);
      }
    } catch (err: any) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchTopics();
  }, []);

  const handleCreateTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newTopicName.trim()) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "create", name: newTopicName.trim() }),
      });
      if (res.ok) {
        setNewTopicName("");
        setCreateModalOpen(false);
        fetchTopics();
      }
    } catch (err: any) {
      alert(`Failed to create topic: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleRenameTopic = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!renamingTopic || !renamedName.trim()) return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "rename",
          oldName: renamingTopic.name,
          newName: renamedName.trim(),
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.remaining > 0) alert(data.message);
        setRenameModalOpen(false);
        setRenamingTopic(null);
        fetchTopics();
      }
    } catch (err: any) {
      alert(`Failed to rename: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleMergeTopics = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!mergeSource || !mergeTarget || mergeSource === mergeTarget) {
      alert("Please select two distinct topics to merge.");
      return;
    }

    if (
      !confirm(
        `Are you sure you want to merge "${mergeSource}" into "${mergeTarget}"? All saved links under "${mergeSource}" will be moved.`
      )
    )
      return;

    setIsSubmitting(true);
    try {
      const res = await fetch("/api/topics", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          action: "merge",
          sourceTopic: mergeSource,
          targetTopic: mergeTarget,
        }),
      });
      if (res.ok) {
        const data = await res.json();
        if (data.remaining > 0) alert(data.message);
        setMergeModalOpen(false);
        setMergeSource("");
        setMergeTarget("");
        fetchTopics();
      }
    } catch (err: any) {
      alert(`Failed to merge: ${err.message}`);
    } finally {
      setIsSubmitting(false);
    }
  };

  const filteredTopics = topics.filter((t) =>
    t.name.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6 animate-in fade-in duration-300">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-2 border-b border-border">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-foreground flex items-center gap-2.5">
            <span>Knowledge Taxonomy & Topics</span>
          </h1>
          <p className="text-sm text-muted-foreground mt-0.5">
            Dynamically synthesized categories organized autonomously by AI
          </p>
        </div>

        <div className="flex items-center gap-2 self-start sm:self-auto">
          <button
            onClick={() => setMergeModalOpen(true)}
            className="px-3 py-1.5 rounded-lg border border-border bg-card text-xs font-medium text-foreground hover:bg-secondary transition-colors flex items-center gap-1.5"
          >
            <GitMerge className="h-3.5 w-3.5 text-muted-foreground" />
            <span>Merge Topics</span>
          </button>
          <button
            onClick={() => setCreateModalOpen(true)}
            className="px-3 py-1.5 rounded-lg bg-primary text-primary-foreground text-xs font-medium hover:opacity-90 transition-colors flex items-center gap-1.5"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>New Topic</span>
          </button>
        </div>
      </div>

      {/* Search Bar */}
      <div className="relative max-w-md">
        <Search className="h-4 w-4 absolute left-3 top-2.5 text-muted-foreground" />
        <input
          type="text"
          placeholder="Filter topics by name..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="w-full pl-9 pr-4 py-2 text-xs bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
        />
      </div>

      {/* Topic Cards Grid */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3">
          <Loader2 className="h-8 w-8 animate-spin text-primary" />
          <div className="text-sm text-muted-foreground">Loading topics from Notion taxonomy...</div>
        </div>
      ) : filteredTopics.length === 0 ? (
        <div className="p-16 text-center border border-dashed border-border rounded-2xl bg-card/40 space-y-3">
          <FolderTree className="h-10 w-10 mx-auto text-muted-foreground/60" />
          <div className="text-base font-semibold text-foreground">No topics yet</div>
          <p className="text-xs text-muted-foreground max-w-sm mx-auto">
            Topics are created dynamically by the AI as you submit links. You can also create one manually using the button above.
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filteredTopics.map((topic) => (
            <div
              key={topic.name}
              className="rounded-xl border border-border bg-card p-5 hover:border-primary/40 transition-all flex flex-col justify-between shadow-sm"
            >
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-mono uppercase tracking-wider text-muted-foreground">
                    Category
                  </span>
                  <div className="flex items-center gap-1.5">
                    <button
                      onClick={() => {
                        setRenamingTopic(topic);
                        setRenamedName(topic.name);
                        setRenameModalOpen(true);
                      }}
                      className="p-1 text-muted-foreground hover:text-foreground transition-colors"
                      title="Rename topic"
                    >
                      <Edit2 className="h-3.5 w-3.5" />
                    </button>
                    <span className="px-2 py-0.5 rounded-full text-xs font-bold bg-secondary text-secondary-foreground">
                      {topic.count} {topic.count === 1 ? "link" : "links"}
                    </span>
                  </div>
                </div>

                <h3 className="font-bold text-lg text-foreground tracking-tight">
                  {topic.name}
                </h3>

                {/* Sample resources preview */}
                {topic.sampleLinks && topic.sampleLinks.length > 0 && (
                  <div className="space-y-1.5 pt-2 border-t border-border">
                    <span className="text-[11px] font-medium text-muted-foreground">
                      Sample Resources:
                    </span>
                    {topic.sampleLinks.map((link) => (
                      <div
                        key={link.id}
                        className="text-xs p-1.5 rounded bg-secondary/50 flex items-center justify-between gap-2"
                      >
                        <a
                          href={link.url}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="truncate hover:text-primary transition-colors flex-1"
                        >
                          {link.name}
                        </a>
                        <RelevanceBadge relevance={link.relevance} />
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-4 mt-4 border-t border-border flex justify-end">
                <Link
                  href={`/links?topic=${encodeURIComponent(topic.name)}`}
                  className="text-xs text-primary font-medium hover:underline inline-flex items-center gap-1"
                >
                  <span>Explore All {topic.name}</span>
                  <ArrowRight className="h-3 w-3" />
                </Link>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Create Topic Modal */}
      {createModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="font-semibold text-lg text-foreground">Add New Knowledge Topic</h3>
            <p className="text-xs text-muted-foreground">
              Define a canonical category in your Notion database taxonomy.
            </p>
            <form onSubmit={handleCreateTopic} className="space-y-4">
              <input
                type="text"
                required
                placeholder="e.g. Distributed Systems"
                value={newTopicName}
                onChange={(e) => setNewTopicName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setCreateModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-muted-foreground hover:bg-secondary rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 text-xs font-medium bg-primary text-primary-foreground rounded-lg hover:opacity-90"
                >
                  {isSubmitting ? "Creating..." : "Create Topic"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Rename Topic Modal */}
      {renameModalOpen && renamingTopic && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="font-semibold text-lg text-foreground">Rename Topic</h3>
            <p className="text-xs text-muted-foreground">
              Renaming "{renamingTopic.name}" will update all {renamingTopic.count} associated links in Notion.
            </p>
            <form onSubmit={handleRenameTopic} className="space-y-4">
              <input
                type="text"
                required
                value={renamedName}
                onChange={(e) => setRenamedName(e.target.value)}
                className="w-full px-3.5 py-2 text-sm bg-background border border-border rounded-lg focus:outline-none focus:ring-2 focus:ring-primary/20"
              />
              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setRenameModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-muted-foreground hover:bg-secondary rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting}
                  className="px-4 py-1.5 text-xs font-medium bg-primary text-primary-foreground rounded-lg hover:opacity-90"
                >
                  {isSubmitting ? "Renaming..." : "Save Name"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Merge Topics Modal */}
      {mergeModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/60 backdrop-blur-sm">
          <div className="bg-card border border-border w-full max-w-md rounded-2xl p-6 shadow-2xl space-y-4">
            <h3 className="font-semibold text-lg text-foreground">Merge Topics</h3>
            <p className="text-xs text-muted-foreground">
              Consolidate two similar categories without deleting any saved links.
            </p>
            <form onSubmit={handleMergeTopics} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Source Topic (will be merged from)
                </label>
                <select
                  required
                  value={mergeSource}
                  onChange={(e) => setMergeSource(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-background border border-border rounded-lg focus:outline-none"
                >
                  <option value="">Select source topic...</option>
                  {topics.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name} ({t.count} links)
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-muted-foreground mb-1">
                  Target Topic (will become the primary category)
                </label>
                <select
                  required
                  value={mergeTarget}
                  onChange={(e) => setMergeTarget(e.target.value)}
                  className="w-full px-3 py-2 text-xs bg-background border border-border rounded-lg focus:outline-none"
                >
                  <option value="">Select target topic...</option>
                  {topics.map((t) => (
                    <option key={t.name} value={t.name}>
                      {t.name}
                    </option>
                  ))}
                </select>
              </div>

              <div className="flex justify-end gap-2 pt-2">
                <button
                  type="button"
                  onClick={() => setMergeModalOpen(false)}
                  className="px-3 py-1.5 text-xs text-muted-foreground hover:bg-secondary rounded-lg"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmitting || !mergeSource || !mergeTarget}
                  className="px-4 py-1.5 text-xs font-medium bg-primary text-primary-foreground rounded-lg hover:opacity-90 disabled:opacity-50"
                >
                  {isSubmitting ? "Merging..." : "Merge Topics"}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
