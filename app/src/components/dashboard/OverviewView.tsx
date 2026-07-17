import { Activity, MessageSquare, ShieldAlert, Users } from "lucide-react";
import React, { useEffect, useMemo, useState } from "react";
import {
  type DashboardChat,
  type DashboardMessage,
  type DashboardSession,
  type DashboardStreamEvent,
  getChats,
  getMessages,
  getStream,
} from "../../dashboard/api-client";

const DEFAULT_DESTRUCTIVE: string[] = [
  "telegram-delete-message",
  "telegram-delete-scheduled",
  "telegram-delete-stories",
  "telegram-delete-topic",
  "telegram-delete-fact-check",
  "telegram-clear-drafts",
  "telegram-revoke-invite-link",
  "telegram-toggle-forum-mode",
  "telegram-set-chat-permissions",
  "telegram-set-chat-reactions",
  "telegram-edit-story",
];

export type OverviewViewProps = {
  session: DashboardSession;
  accountCount?: number;
  onStatus?: (event: DashboardStreamEvent) => void;
};

function OverviewViewInner({ session, accountCount = 0, onStatus }: OverviewViewProps) {
  const [live, setLive] = useState<DashboardStreamEvent>({
    connected: session.connected,
    username: session.username,
    enabled: session.enabled,
    todayCount: session.todayCount,
    dailyLimit: session.dailyLimit,
    accountCount,
  });
  const [chats, setChats] = useState<DashboardChat[]>([]);
  const [messages, setMessages] = useState<DashboardMessage[]>([]);
  const [loadingFeed, setLoadingFeed] = useState(true);
  const [feedError, setFeedError] = useState<string | null>(null);
  const [streamOk, setStreamOk] = useState(false);

  const destructive = useMemo(
    () => (session.destructiveTools?.length ? session.destructiveTools : DEFAULT_DESTRUCTIVE),
    [session.destructiveTools],
  );

  const connected = live.connected ?? session.connected;
  const todayCount = live.todayCount ?? session.todayCount;
  const dailyLimit = live.dailyLimit ?? session.dailyLimit;
  const accounts = live.accountCount ?? accountCount;
  const quotaPct = dailyLimit > 0 ? Math.min(100, Math.round((todayCount / dailyLimit) * 100)) : 0;

  useEffect(() => {
    let cancelled = false;
    setLoadingFeed(true);
    setFeedError(null);

    (async () => {
      try {
        const chatList = await getChats(12);
        if (cancelled) return;
        setChats(chatList);
        const first = chatList[0];
        if (first) {
          const msgs = await getMessages(first.id, 8);
          if (!cancelled) setMessages(msgs);
        } else {
          setMessages([]);
        }
      } catch (err) {
        if (!cancelled) {
          setFeedError(err instanceof Error ? err.message : "Failed to load feed");
        }
      } finally {
        if (!cancelled) setLoadingFeed(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    const es = getStream();

    const onOpen = () => setStreamOk(true);
    const onError = () => setStreamOk(false);

    // Track last known values to avoid unnecessary re-renders
    let lastLive: Record<string, unknown> = {};
    const onMessage = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(String(ev.data)) as DashboardStreamEvent;
        // Only update when values actually change — prevents re-render loop
        const changed = Object.keys(data).some((k) => data[k as keyof DashboardStreamEvent] !== lastLive[k]);
        if (!changed) return;
        lastLive = { ...lastLive, ...data };
        setLive((prev) => ({ ...prev, ...data }));
        onStatus?.(data);
      } catch {
        // ignore malformed stream payloads
      }
    };

    es.addEventListener("open", onOpen);
    es.addEventListener("error", onError);
    es.addEventListener("message", onMessage);
    es.addEventListener("status", onMessage as EventListener);

    return () => {
      es.removeEventListener("open", onOpen);
      es.removeEventListener("error", onError);
      es.removeEventListener("message", onMessage);
      es.removeEventListener("status", onMessage as EventListener);
      es.close();
    };
  }, [onStatus]);

  const progressVariant = quotaPct >= 90 ? "error" : quotaPct >= 70 ? "warning" : "accent";

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Overview</h1>
          <p className="mt-1 text-sm text-muted">
            Live MCP session for <span className="dash-mono text-text">@{session.username || "—"}</span>
          </p>
        </div>
        <div className="flex items-center gap-2">
          <span
            className={`dash-status-dot ${streamOk ? "online" : "offline"}`}
            title={streamOk ? "Event stream connected" : "No active SSE connection"}
          />
          <span className="dash-badge">{streamOk ? "Streaming" : "Disconnected"}</span>
        </div>
      </div>
      <div className="dash-separator-strong" />

      {/* Stat tiles — responsive grid */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        {/* Connection */}
        <div className="dash-stat">
          <div className="mb-3 flex items-center justify-between">
            <span className="dash-label">Connection</span>
            <span
              className={`dash-status-dot ${connected ? "online" : "error"}`}
              title={connected ? "Telegram session active" : "Telegram session disconnected"}
            />
          </div>
          <div className="dash-stat-value">{connected ? "Online" : "Offline"}</div>
          <div className="dash-stat-label">MCP tools {(live.enabled ?? session.enabled) ? "enabled" : "paused"}</div>
        </div>

        {/* Accounts */}
        <div className="dash-stat">
          <div className="mb-3 flex items-center justify-between">
            <span className="dash-label">Accounts</span>
            <Users size={18} className="text-info" />
          </div>
          <div className="dash-stat-value">{accounts}</div>
          <div className="dash-stat-label">Linked Telegram sessions</div>
        </div>

        {/* Live feed count */}
        <div className="dash-stat">
          <div className="mb-3 flex items-center justify-between">
            <span className="dash-label">Live feed</span>
            <MessageSquare size={18} className="text-info" />
          </div>
          <div className="dash-stat-value">{messages.length}</div>
          <div className="dash-stat-label">Recent messages from feed</div>
        </div>

        {/* Destructive quota */}
        <div className="dash-stat">
          <div className="mb-3 flex items-center justify-between">
            <span className="dash-label">Destructive quota</span>
            <ShieldAlert size={18} className="text-warning" />
          </div>
          <div className="dash-stat-value">
            <span className="dash-mono">{todayCount}</span>
            <span className="ml-1 text-sm text-muted">/ {dailyLimit || "∞"}</span>
          </div>
          <div className="mt-3">
            <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
              <div
                className={`h-full rounded-full transition-all duration-300 ${
                  progressVariant === "error" ? "bg-danger" : progressVariant === "warning" ? "bg-warning" : "bg-accent"
                }`}
                style={{ width: `${quotaPct}%` }}
              />
            </div>
            <span className="mt-1 block text-right text-xs text-muted">{quotaPct}% used</span>
          </div>
        </div>
      </div>
      <div className="dash-separator" />

      {/* Two-column section */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Destructive surface */}
        <div className="dash-card">
          <div className="mb-4 flex items-center gap-2">
            <ShieldAlert size={16} className="text-warning" />
            <span className="dash-label">Destructive surface</span>
            <span className="dash-badge">{destructive.length} tools</span>
          </div>
          <div className="flex max-h-64 flex-wrap gap-2 overflow-auto pr-1">
            {destructive.map((name) => (
              <span key={name} className="dash-badge">
                {name}
              </span>
            ))}
          </div>
        </div>

        {/* Recent feed */}
        <div className="dash-card">
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare size={16} className="text-info" />
              <span className="dash-label">Recent feed</span>
            </div>
            {chats[0] ? (
              <span className="max-w-[12rem] truncate text-xs text-muted" title={chats[0].title}>
                {chats[0].title}
              </span>
            ) : null}
          </div>

          {loadingFeed ? (
            <div className="space-y-3">
              <div className="dash-loading-pulse h-4 w-full rounded" />
              <div className="dash-loading-pulse h-4 w-[90%] rounded" />
              <div className="dash-loading-pulse h-4 w-[95%] rounded" />
              <div className="dash-loading-pulse h-4 w-[70%] rounded" />
            </div>
          ) : feedError ? (
            <div className="rounded-lg border border-danger/40 bg-danger/10 px-4 py-3">
              <div className="flex items-start gap-3">
                <div className="flex-1">
                  <p className="text-sm font-medium text-danger">Failed to load feed</p>
                  <p className="mt-1 text-xs text-text/70">{feedError}</p>
                </div>
              </div>
            </div>
          ) : messages.length === 0 ? (
            <div className="dash-empty">
              <MessageSquare size={24} className="dash-empty-icon" />
              <p className="dash-empty-text">No recent messages</p>
              <p className="mt-1 text-xs text-muted">Messages from the first chat will appear here.</p>
            </div>
          ) : (
            <div>
              {messages.map((m) => (
                <div key={m.id} className="border-b border-border py-3 hover:bg-surface-2 transition-colors">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-accent">{m.out ? "You" : m.from || "unknown"}</span>
                    {m.date ? <span className="text-xs text-muted">{formatRelativeTime(m.date)}</span> : null}
                  </div>
                  <p className="line-clamp-3 text-sm text-text/90">{m.text || "—"}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
      <div className="dash-separator" />

      {/* Recent activity */}
      <div className="dash-card">
        <div className="mb-3 flex items-center gap-2">
          <Activity size={16} className="text-accent" />
          <span className="dash-label">Recent activity</span>
          {chats.length > 0 ? <span className="dash-badge">{chats.length} chats</span> : null}
        </div>
        {chats.length === 0 && !loadingFeed ? (
          <div className="dash-empty">
            <MessageSquare size={24} className="dash-empty-icon" />
            <p className="dash-empty-text">No chats returned</p>
            <p className="mt-1 text-xs text-muted">Chat data will appear once loaded.</p>
          </div>
        ) : (
          <div>
            {chats.map((c) => (
              <div key={c.id} className="dash-chat-item">
                <div className="truncate text-sm font-medium">{c.title || c.id}</div>
                <div className="mt-1 flex items-center justify-between text-xs text-muted">
                  <span className="dash-mono">{c.type || "chat"}</span>
                  {typeof c.unread === "number" ? (
                    <span className={`dash-badge ${c.unread > 0 ? "dash-badge-info" : ""}`}>{c.unread}</span>
                  ) : (
                    <span className="dash-badge">—</span>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

/** Format a timestamp as a relative time string for display */
function formatRelativeTime(dateVal: string | number | Date): string {
  const date = typeof dateVal === "string" || typeof dateVal === "number" ? new Date(dateVal) : dateVal;
  const now = Date.now();
  const diffMs = now - date.getTime();
  const diffSec = Math.floor(diffMs / 1000);
  if (diffSec < 60) return "just now";
  const diffMin = Math.floor(diffSec / 60);
  if (diffMin < 60) return `${diffMin}m ago`;
  const diffHr = Math.floor(diffMin / 60);
  if (diffHr < 24) return `${diffHr}h ago`;
  const diffDay = Math.floor(diffHr / 24);
  if (diffDay < 7) return `${diffDay}d ago`;
  return date.toLocaleDateString();
}

export const OverviewView = React.memo(OverviewViewInner);
