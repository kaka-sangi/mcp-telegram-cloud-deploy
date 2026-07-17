import {
  Badge,
  Banner,
  Card,
  EmptyState,
  Grid,
  ProgressBar,
  Skeleton,
  StatusDot,
  Text,
  Timestamp,
} from "@astryxdesign/core";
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

export function OverviewView({ session, accountCount = 0, onStatus }: OverviewViewProps) {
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
    const onMessage = (ev: MessageEvent) => {
      try {
        const data = JSON.parse(String(ev.data)) as DashboardStreamEvent;
        setLive((prev) => ({ ...prev, ...data }));
        onStatus?.(data);
      } catch {
        // ignore malformed stream payloads
      }
    };

    es.addEventListener("open", onOpen);
    es.addEventListener("error", onError);
    es.addEventListener("message", onMessage);
    // some backends emit named "status" events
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
          <StatusDot
            variant={streamOk ? "success" : "neutral"}
            label={streamOk ? "SSE live" : "SSE idle"}
            isPulsing={streamOk}
            tooltip={streamOk ? "Event stream connected" : "No active SSE connection"}
          />
          <Badge variant={streamOk ? "success" : "neutral"} label={streamOk ? "Streaming" : "Disconnected"} />
        </div>
      </div>

      {/* Stat tiles — responsive auto-fill grid */}
      <Grid columns={{ minWidth: 260 }} gap={4}>
        {/* Connection */}
        <Card padding={5}>
          <div className="mb-3 flex items-center justify-between">
            <Text>Connection</Text>
            <StatusDot
              variant={connected ? "success" : "error"}
              label={connected ? "Online" : "Offline"}
              isPulsing={Boolean(connected && streamOk)}
              tooltip={connected ? "Telegram session active" : "Telegram session disconnected"}
            />
          </div>
          <div className="text-2xl font-semibold">{connected ? "Online" : "Offline"}</div>
          <Text color="secondary">MCP tools {(live.enabled ?? session.enabled) ? "enabled" : "paused"}</Text>
        </Card>

        {/* Accounts */}
        <Card padding={5}>
          <div className="mb-3 flex items-center justify-between">
            <Text>Accounts</Text>
            <Users size={18} className="text-info" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold">{accounts}</span>
            <Badge variant="info" label={`${accounts} linked`} />
          </div>
          <Text color="secondary">Linked Telegram sessions</Text>
        </Card>

        {/* Live feed count */}
        <Card padding={5}>
          <div className="mb-3 flex items-center justify-between">
            <Text>Live feed</Text>
            <MessageSquare size={18} className="text-info" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="text-2xl font-semibold">{messages.length}</span>
            {messages.length > 0 ? <Badge variant="success" label={`${messages.length} loaded`} /> : null}
          </div>
          <Text color="secondary">Recent messages from feed</Text>
        </Card>

        {/* Destructive quota with progress bar */}
        <Card padding={5}>
          <div className="mb-3 flex items-center justify-between">
            <Text>Destructive quota</Text>
            <ShieldAlert size={18} className="text-warning" />
          </div>
          <div className="flex items-baseline gap-2">
            <span className="dash-mono text-2xl font-semibold">{todayCount}</span>
            <Text color="secondary">/ {dailyLimit || "∞"}</Text>
          </div>
          <div className="mt-3">
            <ProgressBar
              value={dailyLimit > 0 ? todayCount : 0}
              max={dailyLimit > 0 ? dailyLimit : 100}
              label="Daily usage"
              isLabelHidden
              hasValueLabel
              variant={progressVariant}
              formatValueLabel={() => `${quotaPct}% used`}
            />
          </div>
        </Card>
      </Grid>

      {/* Two-column section */}
      <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
        {/* Destructive surface */}
        <Card padding={5}>
          <div className="mb-4 flex items-center gap-2">
            <ShieldAlert size={16} className="text-warning" />
            <Text>Destructive surface</Text>
            <Badge variant="warning" label={`${destructive.length} tools`} />
          </div>
          <div className="flex max-h-64 flex-wrap gap-2 overflow-auto pr-1">
            {destructive.map((name) => (
              <Badge key={name} variant="neutral" label={name} />
            ))}
          </div>
        </Card>

        {/* Recent feed */}
        <Card padding={5}>
          <div className="mb-4 flex items-center justify-between">
            <div className="flex items-center gap-2">
              <MessageSquare size={16} className="text-info" />
              <Text>Recent feed</Text>
            </div>
            {chats[0] ? (
              <span className="max-w-[12rem] truncate text-xs text-muted" title={chats[0].title}>
                {chats[0].title}
              </span>
            ) : null}
          </div>

          {loadingFeed ? (
            <div className="space-y-3">
              <Skeleton width="100%" height={16} radius={2} index={0} />
              <Skeleton width="90%" height={16} radius={2} index={1} />
              <Skeleton width="95%" height={16} radius={2} index={2} />
              <Skeleton width="70%" height={16} radius={2} index={3} />
            </div>
          ) : feedError ? (
            <Banner
              status="error"
              title="Failed to load feed"
              description={feedError}
              isDismissable
              container="section"
            />
          ) : messages.length === 0 ? (
            <EmptyState
              title="No recent messages"
              description="Messages from the first chat will appear here."
              icon={<MessageSquare size={24} />}
              isCompact
            />
          ) : (
            <div className="space-y-2">
              {messages.map((m) => (
                <div key={m.id} className="rounded-lg border border-border bg-surface-2/50 px-3 py-2">
                  <div className="mb-1 flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-accent">{m.out ? "You" : m.from || "unknown"}</span>
                    {m.date ? <Timestamp value={m.date} format="relative" /> : null}
                  </div>
                  <p className="line-clamp-3 text-sm text-text/90">{m.text || "—"}</p>
                </div>
              ))}
            </div>
          )}
        </Card>
      </div>

      {/* Recent activity */}
      <Card padding={5}>
        <div className="mb-3 flex items-center gap-2">
          <Activity size={16} className="text-accent" />
          <Text>Recent activity</Text>
          {chats.length > 0 ? <Badge variant="info" label={`${chats.length} chats`} /> : null}
        </div>
        {chats.length === 0 && !loadingFeed ? (
          <EmptyState
            title="No chats returned"
            description="Chat data will appear once loaded."
            icon={<MessageSquare size={24} />}
            isCompact
          />
        ) : (
          <Grid columns={{ minWidth: 280 }} gap={2}>
            {chats.map((c) => (
              <div key={c.id} className="rounded-xl border border-border bg-bg/60 px-3 py-2.5">
                <div className="truncate text-sm font-medium">{c.title || c.id}</div>
                <div className="mt-1 flex items-center justify-between text-xs text-muted">
                  <span className="dash-mono">{c.type || "chat"}</span>
                  {typeof c.unread === "number" ? (
                    <Badge variant={c.unread > 0 ? "info" : "neutral"} label={`${c.unread}`} />
                  ) : (
                    <Badge variant="neutral" label="—" />
                  )}
                </div>
              </div>
            ))}
          </Grid>
        )}
      </Card>
    </div>
  );
}

export default OverviewView;
