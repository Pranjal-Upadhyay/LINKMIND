import {
  BookOpen,
  Code2,
  FileCode2,
  FileText,
  Globe,
  GraduationCap,
  Share2,
  Video,
  Wrench,
} from "lucide-react";
import { ContentType, Source } from "@/lib/notion/types";

interface ContentTypeIconProps {
  type?: ContentType | string;
  className?: string;
}

export function ContentTypeIcon({ type, className = "h-4 w-4" }: ContentTypeIconProps) {
  switch (type) {
    case "GitHub Repository":
      return <Code2 className={className} />;
    case "Video":
      return <Video className={className} />;
    case "Tutorial":
      return <GraduationCap className={className} />;
    case "Documentation":
      return <BookOpen className={className} />;
    case "Article":
      return <FileText className={className} />;
    case "Tool":
      return <Wrench className={className} />;
    case "Research Paper":
      return <FileCode2 className={className} />;
    case "Social Media Post":
      return <Share2 className={className} />;
    default:
      return <Globe className={className} />;
  }
}

export function SourceBadge({ source }: { source?: Source | string }) {
  const getBadgeStyle = () => {
    switch (source) {
      case "GitHub":
        return "bg-neutral-100 text-neutral-800 dark:bg-neutral-800 dark:text-neutral-200 border-neutral-300 dark:border-neutral-700";
      case "YouTube":
        return "bg-red-50 text-red-700 dark:bg-red-950/40 dark:text-red-400 border-red-200 dark:border-red-900";
      case "X / Twitter":
        return "bg-sky-50 text-sky-700 dark:bg-sky-950/40 dark:text-sky-400 border-sky-200 dark:border-sky-900";
      case "WhatsApp":
        return "bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400 border-emerald-200 dark:border-emerald-900";
      default:
        return "bg-secondary text-secondary-foreground border-border";
    }
  };

  return (
    <span
      className={`inline-flex items-center gap-1 px-2 py-0.5 text-xs font-medium rounded-md border ${getBadgeStyle()}`}
    >
      {source || "Website"}
    </span>
  );
}
