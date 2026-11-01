import type { Metadata } from "next";
import "./globals.css";
import { AppShell } from "@/components/AppShell";

export const metadata: Metadata = {
  title: "LinkMind — AI Personal Knowledge Organizer",
  description:
    "AI-powered knowledge management system that extracts, classifies, and automatically organizes web links into Notion.",
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className="dark" suppressHydrationWarning>
      <body className="bg-background text-foreground antialiased min-h-screen">
        <AppShell>{children}</AppShell>
      </body>
    </html>
  );
}
