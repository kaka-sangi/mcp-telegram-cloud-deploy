import {
  ArrowDownToLine,
  ClipboardList,
  LayoutDashboard,
  LogOut,
  MessageSquare,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import React, { useCallback, useState } from "react";

export type DashView = "Overview" | "Accounts" | "Messages" | "Settings" | "Audit" | "Access" | "Import";

interface NavItem {
  id: DashView;
  label: string;
  icon: React.ReactNode;
  desc: string;
}

interface NavSection {
  title: string;
  items: NavItem[];
}

const NAV_SECTIONS: NavSection[] = [
  {
    title: "Dashboard",
    items: [{ id: "Overview", label: "Overview", icon: <LayoutDashboard size={18} />, desc: "Dashboard summary" }],
  },
  {
    title: "Management",
    items: [
      { id: "Accounts", label: "Accounts", icon: <Users size={18} />, desc: "Manage Telegram accounts" },
      { id: "Messages", label: "Messages", icon: <MessageSquare size={18} />, desc: "Browse messages" },
      { id: "Import", label: "Session Bridge", icon: <ArrowDownToLine size={18} />, desc: "Import Telethon sessions" },
    ],
  },
  {
    title: "Admin",
    items: [
      { id: "Settings", label: "Settings", icon: <Settings size={18} />, desc: "Destructive tools & limits" },
      { id: "Audit", label: "Audit Logs", icon: <ClipboardList size={18} />, desc: "Operation history" },
      { id: "Access", label: "Access", icon: <ShieldCheck size={18} />, desc: "OAuth token management" },
    ],
  },
];

const VIEW_TITLE: Record<DashView, string> = {
  Overview: "Overview",
  Accounts: "Accounts",
  Messages: "Messages",
  Settings: "Settings",
  Audit: "Audit Logs",
  Access: "Access",
  Import: "Session Bridge",
};

function Sidebar({
  view,
  onNavigate,
  accountHandle,
  connected,
  accountCount,
  live,
  collapsed,
  onClose,
}: {
  view: DashView;
  onNavigate: (v: DashView) => void;
  accountHandle: string;
  connected: boolean;
  accountCount?: number;
  live?: boolean;
  collapsed: boolean;
  onClose: () => void;
}) {
  return (
    <>
      {/* Mobile overlay */}
      {!collapsed && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={onClose} />}
      <aside
        className={[
          "fixed left-0 top-0 z-50 flex h-full flex-col border-r",
          "bg-[var(--dash-bg-alt,#0B1020)] border-[var(--dash-border,rgba(148,163,184,0.20))]",
          "transition-transform duration-200 ease-in-out",
          collapsed ? "-translate-x-full" : "translate-x-0",
          "lg:relative lg:translate-x-0 lg:w-64",
        ].join(" ")}
      >
        {/* Logo / Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-[var(--color-border,#E8F1F64D)]">
          <div className="flex items-center gap-2.5">
            <span className="text-[var(--dash-accent,#22c55e)] text-lg leading-none">◆</span>
            <div>
              <div className="font-semibold text-sm text-[var(--dash-text,#f8fafc)]">mcp-telegram</div>
              <div className="text-[11px] text-[var(--dash-text-muted,#64748b)]">Control plane</div>
            </div>
          </div>
          <button
            onClick={onClose}
            className="lg:hidden text-[var(--dash-text-muted,#64748b)] hover:text-[var(--dash-text,#f8fafc)] p-1 rounded transition-colors"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M18 6 6 18" />
              <path d="m6 6 12 12" />
            </svg>
          </button>
        </div>

        {/* Nav */}
        <nav className="flex-1 overflow-y-auto px-3 py-4 dash-scroll">
          {NAV_SECTIONS.map((section, si) => (
            <div key={section.title}>
              {si > 0 && <div className="dash-separator my-3 mx-3" />}
              <div className="px-3 pb-1 pt-1">
                <span className="text-[10px] font-semibold uppercase tracking-widest text-[var(--dash-text-muted,#64748b)]">
                  {section.title}
                </span>
              </div>
              <div className="space-y-0.5">
                {section.items.map((item) => (
                  <button
                    key={item.id}
                    onClick={() => {
                      onNavigate(item.id);
                      onClose();
                    }}
                    className={[
                      "dash-btn dash-btn-ghost w-full !justify-start !gap-3",
                      "focus-visible:outline-2 focus-visible:outline-[var(--dash-border-focus,rgba(56,189,248,0.7))] focus-visible:outline-offset-2",
                      view === item.id
                        ? "bg-[var(--dash-accent-soft,rgba(34,197,94,0.12))] text-[var(--dash-accent,#22c55e)] border-[var(--dash-accent,rgba(34,197,94,0.25))] relative"
                        : "text-[var(--dash-text-secondary,#cbd5e1)] relative",
                    ].join(" ")}
                  >
                    {view === item.id && (
                      <span className="absolute left-0 top-1/2 -translate-y-1/2 w-0.5 h-5 bg-[var(--dash-accent,#22c55e)] rounded-full" />
                    )}
                    <span className="flex-shrink-0">{item.icon}</span>
                    <div className="flex flex-col">
                      <span className="text-sm font-medium">{item.label}</span>
                      <span className="text-[11px] text-[var(--dash-text-muted,#64748b)]">{item.desc}</span>
                    </div>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </nav>

        {/* Footer: account info */}
        <div className="px-4 py-3 border-t border-[var(--color-border,#E8F1F64D)]">
          <div className="flex items-center gap-3">
            <span
              className={[
                "inline-block w-2 h-2 rounded-full flex-shrink-0",
                connected
                  ? "bg-[var(--dash-success,#22c55e)] shadow-[0_0_6px_rgba(34,197,94,0.5)]"
                  : "bg-[var(--dash-text-muted,#64748b)]",
              ].join(" ")}
            />
            <div className="flex-1 min-w-0">
              <div className="text-xs font-medium text-[var(--dash-text,#f8fafc)] truncate">@{accountHandle}</div>
              <div className="dash-badge text-[10px] text-[var(--dash-text-muted,#64748b)]">
                {accountCount ?? 1} account{accountCount === 1 ? "" : "s"}
                {live && connected ? " · live" : ""}
              </div>
            </div>
          </div>
        </div>
      </aside>
    </>
  );
}

export const Shell = React.memo(function Shell({
  children,
  accountHandle,
  connected,
  view,
  onNavigate,
  accountCount,
  live,
}: {
  children: React.ReactNode;
  accountHandle: string;
  connected: boolean;
  view: DashView;
  onNavigate: (v: DashView) => void;
  accountCount?: number;
  live?: boolean;
}) {
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const closeSidebar = useCallback(() => setSidebarOpen(false), []);

  return (
    <div className="dash-shell flex min-h-screen">
      <Sidebar
        view={view}
        onNavigate={onNavigate}
        accountHandle={accountHandle}
        connected={connected}
        accountCount={accountCount ?? 0}
        live={live ?? false}
        collapsed={!sidebarOpen}
        onClose={closeSidebar}
      />

      {/* Main content area */}
      <div className="flex-1 flex flex-col min-h-screen lg:ml-0 border-l border-[var(--color-border,#E8F1F64D)]">
        <header className="sticky top-0 z-30 lg:hidden flex items-center gap-3 px-4 py-3 border-b border-[var(--color-border,#E8F1F64D)] bg-[var(--dash-bg,#070B15)]">
          <button
            onClick={() => setSidebarOpen(true)}
            className="p-1.5 rounded-lg text-[var(--dash-text-muted,#64748b)] hover:text-[var(--dash-text,#f8fafc)] hover:bg-[var(--dash-surface-alt,#1a2332)] transition-colors"
            aria-label="Open menu"
          >
            <svg
              xmlns="http://www.w3.org/2000/svg"
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            >
              <path d="M3 12h18" />
              <path d="M3 6h18" />
              <path d="M3 18h18" />
            </svg>
          </button>
          <div className="flex items-center gap-2">
            <span className="text-[var(--dash-accent,#22c55e)]">◆</span>
            <span className="font-semibold text-sm text-[var(--dash-text,#f8fafc)]">mcp-telegram</span>
          </div>
          <div className="ml-auto flex items-center gap-2">
            <span
              className={[
                "inline-block w-1.5 h-1.5 rounded-full",
                connected ? "bg-[var(--dash-success,#22c55e)]" : "bg-[var(--dash-text-muted,#64748b)]",
              ].join(" ")}
            />
            <span className="text-xs text-[var(--dash-text-muted,#64748b)]">@{accountHandle}</span>
          </div>
        </header>

        {/* Top bar (desktop) */}
        <header className="hidden lg:flex items-center justify-between px-8 py-3 border-b border-[var(--color-border,#E8F1F64D)] bg-[var(--dash-bg,#070B15)]">
          <div className="flex items-center gap-2.5">
            <span className="text-[var(--dash-accent,#22c55e)] text-base leading-none">◆</span>
            <span className="font-semibold text-sm text-[var(--dash-text,#f8fafc)]">mcp-telegram</span>
            <span className="text-[var(--dash-text-muted,#64748b)] mx-1">/</span>
            <span className="text-sm text-[var(--dash-text-muted,#64748b)]">{VIEW_TITLE[view]}</span>
          </div>
          <div className="flex items-center gap-3">
            <span
              className={[
                "inline-block w-1.5 h-1.5 rounded-full",
                connected ? "bg-[var(--dash-success,#22c55e)]" : "bg-[var(--dash-text-muted,#64748b)]",
              ].join(" ")}
            />
            <span className="text-xs text-[var(--dash-text-muted,#64748b)]">@{accountHandle}</span>
            {accountCount != null && (
              <span className="text-xs text-[var(--dash-text-muted,#64748b)]">· {accountCount} acc</span>
            )}
          </div>
        </header>

        {/* Scrollable content */}
        <main className="dash-scroll flex-1 overflow-y-auto px-4 py-5 lg:px-8 lg:py-8">
          <div className="mx-auto max-w-6xl">{children}</div>
        </main>
      </div>
    </div>
  );
});

export default Shell;
