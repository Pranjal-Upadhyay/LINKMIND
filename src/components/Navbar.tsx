"use client";

import Link from "next/link";
import { Brain, Menu, Plus, X } from "lucide-react";
import { useState } from "react";
import { ThemeToggle } from "./ThemeToggle";

interface NavbarProps {
  onOpenAddModal: () => void;
  pendingReviewCount?: number;
}

export function Navbar({ onOpenAddModal, pendingReviewCount = 0 }: NavbarProps) {
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  return (
    <header className="md:hidden border-b border-border bg-card/80 backdrop-blur-md sticky top-0 z-40 px-4 h-16 flex items-center justify-between">
      <Link href="/" className="flex items-center gap-2">
        <div className="h-7 w-7 rounded-lg bg-primary text-primary-foreground flex items-center justify-center font-bold">
          <Brain className="h-4 w-4" />
        </div>
        <span className="font-semibold text-foreground text-sm tracking-tight">LinkMind</span>
      </Link>

      <div className="flex items-center gap-2">
        <button
          onClick={onOpenAddModal}
          className="p-1.5 rounded-lg bg-primary text-primary-foreground text-xs flex items-center gap-1 px-2.5 font-medium"
        >
          <Plus className="h-3.5 w-3.5" />
          <span>Add</span>
        </button>
        <ThemeToggle />
        <button
          onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
          className="p-2 text-muted-foreground hover:text-foreground"
          aria-label="Toggle Navigation Menu"
        >
          {mobileMenuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {mobileMenuOpen && (
        <div className="absolute top-16 left-0 right-0 bg-card border-b border-border p-4 shadow-xl flex flex-col gap-2">
          <Link
            href="/"
            onClick={() => setMobileMenuOpen(false)}
            className="px-3 py-2 text-sm font-medium hover:bg-secondary rounded-lg"
          >
            Dashboard
          </Link>
          <Link
            href="/links"
            onClick={() => setMobileMenuOpen(false)}
            className="px-3 py-2 text-sm font-medium hover:bg-secondary rounded-lg"
          >
            All Links
          </Link>
          <Link
            href="/inbox"
            onClick={() => setMobileMenuOpen(false)}
            className="px-3 py-2 text-sm font-medium hover:bg-secondary rounded-lg"
          >
            Inbox
          </Link>
          <Link
            href="/topics"
            onClick={() => setMobileMenuOpen(false)}
            className="px-3 py-2 text-sm font-medium hover:bg-secondary rounded-lg"
          >
            Topics
          </Link>
          <Link
            href="/review"
            onClick={() => setMobileMenuOpen(false)}
            className="px-3 py-2 text-sm font-medium hover:bg-secondary rounded-lg flex items-center justify-between"
          >
            <span>Review Queue</span>
            {pendingReviewCount > 0 && (
              <span className="px-2 py-0.5 text-xs bg-amber-100 text-amber-800 rounded-full font-bold">
                {pendingReviewCount}
              </span>
            )}
          </Link>
          <Link
            href="/settings"
            onClick={() => setMobileMenuOpen(false)}
            className="px-3 py-2 text-sm font-medium hover:bg-secondary rounded-lg"
          >
            Settings
          </Link>
        </div>
      )}
    </header>
  );
}
