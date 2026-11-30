"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth-context";
import { Sidebar } from "@/components/Sidebar";
import { ResearchView } from "@/components/ResearchView";
import { HistoryDrawer } from "@/components/HistoryDrawer";
import { SettingsModal } from "@/components/SettingsModal";
import type { SavedReportDoc } from "@/lib/firestore";

export default function WorkspacePage() {
  const { user, loading } = useAuth();
  const router = useRouter();

  const [activeNav, setActiveNav] = useState("new");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [drawerTab, setDrawerTab] = useState<"history" | "reports">("history");
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [loadedReport, setLoadedReport] = useState<SavedReportDoc | null>(null);
  const [rerunQuery, setRerunQuery] = useState<string | null>(() => {
    if (typeof window !== "undefined") {
      return new URLSearchParams(window.location.search).get("q");
    }
    return null;
  });
  const [resetSignal, setResetSignal] = useState(0);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  function handleSelectNav(key: string) {
    if (key === "new") {
      setActiveNav("new");
      setLoadedReport(null);
      setRerunQuery(null);
      setResetSignal((c) => c + 1);
    } else if (key === "history") {
      setActiveNav("history");
      setDrawerTab("history");
      setDrawerOpen(true);
    } else if (key === "reports") {
      setActiveNav("reports");
      setDrawerTab("reports");
      setDrawerOpen(true);
    } else if (key === "companies") {
      alert("Company Focus Tracking & Watchlists are coming soon in the next roadmap update!");
    } else if (key === "settings") {
      setSettingsOpen(true);
    }
  }

  function handleCloseDrawer() {
    setDrawerOpen(false);
    setActiveNav("new");
  }

  function handleSelectReport(report: SavedReportDoc) {
    setLoadedReport(report);
    setRerunQuery(null);
    setDrawerOpen(false);
    setActiveNav("new");
  }

  function handleRerunQuery(query: string) {
    setLoadedReport(null);
    setRerunQuery(query);
    setDrawerOpen(false);
    setActiveNav("new");
  }

  if (loading || !user) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-canvas">
        <div className="flex items-center gap-3 text-muted">
          <svg className="animate-spin" width="20" height="20" viewBox="0 0 24 24" fill="none">
            <circle cx="12" cy="12" r="9" stroke="currentColor" strokeWidth="3" opacity="0.25" />
            <path d="M21 12a9 9 0 0 0-9-9" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
          </svg>
          Loading workspace…
        </div>
      </div>
    );
  }

  return (
    <div className="flex h-screen overflow-hidden bg-canvas">
      <Sidebar activeNav={activeNav} onSelectNav={handleSelectNav} />
      <main className="flex flex-1 flex-col overflow-hidden">
        <ResearchView
          loadedReport={loadedReport}
          onClearLoadedReport={() => setLoadedReport(null)}
          initialQuery={rerunQuery}
          resetSignal={resetSignal}
        />
      </main>

      {/* Interactive History & Saved Reports Slide-over Drawer */}
      <HistoryDrawer
        isOpen={drawerOpen}
        onClose={handleCloseDrawer}
        initialTab={drawerTab}
        onSelectReport={handleSelectReport}
        onRerunQuery={handleRerunQuery}
      />

      {/* Interactive Settings & Preferences Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        onClose={() => setSettingsOpen(false)}
      />
    </div>
  );
}
