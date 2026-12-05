"use client";

import { useEffect, useState } from "react";
import { Sidebar } from "./Sidebar";
import { Navbar } from "./Navbar";
import { AddLinkModal } from "./AddLinkModal";

export function AppShell({ children }: { children: React.ReactNode }) {
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [pendingReviewCount, setPendingReviewCount] = useState(0);

  const fetchPendingCount = async () => {
    try {
      const res = await fetch("/api/review-queue");
      if (res.ok) {
        const data = await res.json();
        setPendingReviewCount(data.totalPending || 0);
      }
    } catch {
      // Ignore background fetch error
    }
  };

  useEffect(() => {
    fetchPendingCount();
    const interval = setInterval(fetchPendingCount, 30000); // 30s poll for badge
    const handleSync = () => fetchPendingCount();
    window.addEventListener("linkmind:review-updated", handleSync);
    return () => {
      clearInterval(interval);
      window.removeEventListener("linkmind:review-updated", handleSync);
    };
  }, []);

  return (
    <div className="flex min-h-screen">
      {/* Desktop Sidebar */}
      <div className="hidden md:block">
        <Sidebar
          onOpenAddModal={() => setIsAddModalOpen(true)}
          pendingReviewCount={pendingReviewCount}
        />
      </div>

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        <Navbar
          onOpenAddModal={() => setIsAddModalOpen(true)}
          pendingReviewCount={pendingReviewCount}
        />
        <main className="flex-1 p-6 lg:p-8 max-w-7xl mx-auto w-full">
          {children}
        </main>
      </div>

      {/* Global Add Link Modal */}
      <AddLinkModal
        isOpen={isAddModalOpen}
        onClose={() => setIsAddModalOpen(false)}
        onSuccess={() => {
          fetchPendingCount();
        }}
      />
    </div>
  );
}
