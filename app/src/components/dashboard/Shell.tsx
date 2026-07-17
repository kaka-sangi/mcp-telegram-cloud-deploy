import { AppShell, Badge, SideNav, SideNavItem, SideNavSection, StatusDot, TopNav } from "@astryxdesign/core";
import {
  ArrowDownToLine,
  ClipboardList,
  LayoutDashboard,
  MessageSquare,
  Settings,
  ShieldCheck,
  Users,
} from "lucide-react";
import type React from "react";

export type DashView = "Overview" | "Accounts" | "Messages" | "Settings" | "Audit" | "Access" | "Import";

const NAV: { id: DashView; label: string; icon: React.ReactNode }[] = [
  { id: "Overview", label: "Overview", icon: <LayoutDashboard size={18} /> },
  { id: "Accounts", label: "Accounts", icon: <Users size={18} /> },
  { id: "Messages", label: "Messages", icon: <MessageSquare size={18} /> },
  { id: "Import", label: "Session Bridge", icon: <ArrowDownToLine size={18} /> },
  { id: "Settings", label: "Settings", icon: <Settings size={18} /> },
  { id: "Audit", label: "Audit Logs", icon: <ClipboardList size={18} /> },
  { id: "Access", label: "Access", icon: <ShieldCheck size={18} /> },
];

export function Shell({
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
  return (
    <AppShell
      variant="elevated"
      height="fill"
      contentPadding={0}
      topNav={
        <TopNav
          label="Control plane"
          heading={
            <span className="flex items-center gap-2 px-1 font-mono text-sm font-semibold tracking-tight">
              <span className="text-accent">◆</span> mcp-telegram control plane
            </span>
          }
          endContent={
            <div className="flex items-center gap-2 pr-2">
              <Badge
                variant={typeof accountCount === "number" && accountCount > 1 ? "info" : "neutral"}
                label={`${accountCount ?? 1} account${accountCount === 1 ? "" : "s"}`}
              />
              <StatusDot
                variant={connected ? "success" : "error"}
                label={connected ? "Telegram connected" : "Telegram disconnected"}
                isPulsing={Boolean(connected && live)}
                tooltip={connected ? "Active Telegram session" : "No active Telegram session"}
              />
              <span className="font-mono text-xs text-muted">@{accountHandle}</span>
            </div>
          }
        />
      }
      sideNav={
        <SideNav header={<div className="px-1 pb-1 text-xs uppercase tracking-widest text-muted">Navigate</div>}>
          <SideNavSection title="Control plane" isHeaderHidden>
            {NAV.map((item) => (
              <SideNavItem
                key={item.id}
                label={item.label}
                icon={item.icon}
                isSelected={view === item.id}
                onClick={() => onNavigate(item.id)}
              />
            ))}
          </SideNavSection>
        </SideNav>
      }
    >
      <div className="dash-scroll h-full overflow-y-auto px-6 py-6 lg:px-10 lg:py-8">
        <div className="mx-auto max-w-6xl">{children}</div>
      </div>
    </AppShell>
  );
}

export default Shell;
