"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Brain,
  Compass,
  Database,
  ExternalLink,
  FolderTree,
  Inbox,
  Layers,
  ListOrdered,
  Plus,
  Settings,
  ShieldAlert,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { ThemeToggle } from "./ThemeToggle";

interface SidebarProps {
  onOpenAddModal: () => void;
  pendingReviewCount?: number;
}

const navItems = [
  { label: "Dashboard", href: "/", icon: Compass },
  { label: "All Links", href: "/links", icon: Database },
  { label: "Inbox", href: "/inbox", icon: Inbox },
  { label: "Topics", href: "/topics", icon: FolderTree },
  { label: "Review Queue", href: "/review", icon: ShieldAlert, hasBadge: true },
  { label: "Settings", href: "/settings", icon: Settings },
];

export function Sidebar({ onOpenAddModal, pendingReviewCount = 0 }: SidebarProps) {
  const pathname = usePathname();

  return (
    <aside className="w-64 border-r border-border bg-card/60 backdrop-blur-md flex flex-col h-screen sticky top-0 select-none">
      {/* Brand Header */}
      <div className="h-16 flex items-center justify-between px-5 border-b border-border">
        <Link href="/" className="flex items-center gap-2.5">
          <div className="h-8 w-8 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold shadow-sm">
            <Brain className="h-4 w-4" />
          </div>
          <div>
            <span className="font-semibold text-foreground tracking-tight text-base">LinkMind</span>
            <span className="text-[10px] text-muted-foreground block -mt-1 font-mono uppercase tracking-wider">
              AI Knowledge OS
            </span>
          </div>
        </Link>
        <ThemeToggle />
      </div>

      {/* Action Button */}
      <div className="p-4">
        <button
          onClick={onOpenAddModal}
          className="w-full flex items-center justify-center gap-2 py-2.5 px-4 rounded-lg bg-primary text-primary-foreground hover:opacity-95 font-medium text-sm transition-all shadow-sm active:scale-[0.98]"
        >
          <Plus className="h-4 w-4" />
          <span>Add New Link</span>
        </button>
      </div>

      {/* Nav items */}
      <nav className="flex-1 px-3 space-y-1">
        {navItems.map((item) => {
          const isActive =
            item.href === "/"
              ? pathname === "/"
              : pathname.startsWith(item.href);
          const Icon = item.icon;

          return (
            <Link
              key={item.href}
              href={item.href}
              className={cn(
                "flex items-center justify-between px-3 py-2 rounded-lg text-sm font-medium transition-colors",
                isActive
                  ? "bg-secondary text-foreground font-semibold"
                  : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
              )}
            >
              <div className="flex items-center gap-3">
                <Icon className={cn("h-4 w-4", isActive ? "text-primary" : "text-muted-foreground")} />
                <span>{item.label}</span>
              </div>
              {item.hasBadge && pendingReviewCount > 0 && (
                <span className="inline-flex items-center justify-center px-2 py-0.5 text-xs font-bold leading-none text-amber-800 bg-amber-100 dark:bg-amber-950 dark:text-amber-300 rounded-full">
                  {pendingReviewCount}
                </span>
              )}
            </Link>
          );
        })}
      </nav>

      {/* Footer Info */}
      <div className="p-4 border-t border-border space-y-2">
        <a
          href="https://www.notion.so"
          target="_blank"
          rel="noopener noreferrer"
          className="flex items-center justify-between text-xs text-muted-foreground hover:text-foreground p-2 rounded-md hover:bg-secondary transition-colors"
        >
          <div className="flex items-center gap-2">
            <div className="h-2 w-2 rounded-full bg-emerald-500 animate-pulse" />
            <span className="truncate">Notion Database</span>
          </div>
          <ExternalLink className="h-3 w-3" />
        </a>
        <div className="text-[11px] text-muted-foreground/70 px-2 font-mono">
          Powered by Groq & Notion
        </div>
      </div>
    </aside>
  );
}
