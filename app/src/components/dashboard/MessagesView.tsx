import { ArrowLeft, Inbox, MessageSquare, RefreshCw } from "lucide-react";
import React, { useCallback, useEffect, useRef, useState } from "react";
import { type DashboardChat, type DashboardMessage, getChats, getMessages } from "../../dashboard/api-client";

function MessagesViewInner() {
  const [chats, setChats] = useState<DashboardChat[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<DashboardMessage[]>([]);
  const [loadingChats, setLoadingChats] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [mobileView, setMobileView] = useState<"list" | "messages">("list");
  const activeIdRef = useRef(activeId);
  activeIdRef.current = activeId;

  const loadChats = useCallback(async () => {
    setLoadingChats(true);
    setError(null);
    try {
      const list = await getChats(50);
      setChats(list);
      const currentId = activeIdRef.current;
      if (currentId && !list.some((c) => c.id === currentId)) {
        setActiveId(null);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingChats(false);
    }
  }, []);

  useEffect(() => {
    void loadChats();
  }, [loadChats]);

  useEffect(() => {
    if (!activeId) {
      setMessages([]);
      return;
    }
    let cancelled = false;
    setLoadingMsgs(true);
    setMessages([]);
    getMessages(activeId, 60)
      .then((msgs) => {
        if (!cancelled) setMessages(msgs);
      })
      .catch((e) => {
        if (!cancelled) {
          setMessages([]);
          setError((e as Error).message);
        }
      })
      .finally(() => {
        if (!cancelled) setLoadingMsgs(false);
      });
    return () => {
      cancelled = true;
    };
  }, [activeId]);

  const active = chats.find((c) => c.id === activeId) ?? null;

  const messagesEndRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!loadingMsgs && messages.length > 0) {
      const timer = setTimeout(() => messagesEndRef.current?.scrollIntoView({ behavior: "smooth" }), 50);
      return () => clearTimeout(timer);
    }
  }, [loadingMsgs, messages]);

  const formatDate = (d: string | null | undefined): string => {
    if (!d) return "";
    try {
      return new Date(d).toLocaleString();
    } catch {
      return d;
    }
  };

  const selectChat = (id: string) => {
    setActiveId(id);
    setMobileView("messages");
  };

  return (
    <div className="flex h-full flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">Messages</h1>
        <p className="text-sm text-muted">Realtime-ready dialog browser for the active Telegram account</p>
      </div>

      {error ? (
        <div className="rounded-xl border border-red-500/30 bg-red-500/10 px-4 py-3 text-sm text-red-400">
          <div className="flex items-start justify-between gap-4">
            <div>
              <strong className="font-semibold">Failed to load</strong>
              <p className="mt-1 text-red-400/80">{error}</p>
            </div>
            <button
              type="button"
              onClick={() => setError(null)}
              className="shrink-0 text-red-400 hover:text-red-300"
              aria-label="Dismiss"
            >
              ×
            </button>
          </div>
        </div>
      ) : null}

      <div className="grid min-h-[520px] flex-1 grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
        {/* Chat list — left pane */}
        <div
          className={`flex flex-col overflow-hidden rounded-xl border border-border bg-surface ${activeId && mobileView === "messages" ? "hidden lg:flex" : "flex"}`}
        >
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="text-sm font-semibold">Chats</span>
            <button
              type="button"
              onClick={() => void loadChats()}
              className="rounded-lg p-1.5 text-muted transition-colors hover:bg-border/50"
              aria-label="Refresh chats"
            >
              <RefreshCw size={16} />
            </button>
          </div>
          <div className="flex-1 overflow-y-auto dash-scroll">
            {loadingChats ? (
              <div className="space-y-2 p-3">
                <div className="dash-loading-pulse h-12 rounded-lg bg-border/50" />
                <div className="dash-loading-pulse h-12 rounded-lg bg-border/50" />
                <div className="dash-loading-pulse h-12 rounded-lg bg-border/50" />
                <div className="dash-loading-pulse h-12 rounded-lg bg-border/50" />
              </div>
            ) : chats.length === 0 ? (
              <div className="dash-empty">
                <div className="dash-empty-icon">
                  <MessageSquare size={40} />
                </div>
                <div className="dash-empty-text">
                  <p className="font-medium">No chats</p>
                  <p className="text-sm text-muted">Connect a session first.</p>
                </div>
              </div>
            ) : (
              <div className="p-1">
                {chats.map((chat, i) => (
                  <React.Fragment key={chat.id}>
                    {i > 0 && <div className="dash-separator mx-3" />}
                    <button
                      type="button"
                      onClick={() => selectChat(chat.id)}
                      className={`dash-chat-item ${chat.id === activeId ? "active" : ""}`}
                    >
                      <MessageSquare
                        size={16}
                        className={`shrink-0 ${chat.id === activeId ? "text-accent" : "text-muted"}`}
                      />
                      <div className="min-w-0 flex-1">
                        <span className="dash-chat-name truncate">{chat.title}</span>
                      </div>
                      <div className="flex items-center gap-2">
                        {chat.type && (
                          <span className="whitespace-nowrap rounded-full bg-border/50 px-2 py-0.5 text-[10px] font-medium text-muted">
                            {chat.type}
                          </span>
                        )}
                        {(chat.unread ?? 0) > 0 && (
                          <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-accent px-1.5 text-[10px] font-bold text-accent-foreground">
                            {chat.unread}
                          </span>
                        )}
                      </div>
                    </button>
                  </React.Fragment>
                ))}
              </div>
            )}
          </div>
        </div>

        {/* Message thread — right pane */}
        {active ? (
          <div
            className={`flex flex-col overflow-hidden rounded-xl border border-border bg-surface ${mobileView === "list" ? "hidden lg:flex" : "flex"}`}
          >
            <div className="flex items-center gap-3 border-b border-border px-4 py-3">
              <button
                type="button"
                onClick={() => setMobileView("list")}
                className="rounded-lg p-1.5 text-muted transition-colors hover:bg-border/50 lg:hidden"
                aria-label="Back to chats"
              >
                <ArrowLeft size={18} />
              </button>
              <div className="min-w-0 flex-1">
                <div className="truncate font-semibold">{active.title}</div>
                <div className="dash-mono truncate text-xs text-muted">{active.id}</div>
              </div>
              {(active.unread ?? 0) > 0 && (
                <span className="shrink-0 rounded-full bg-accent px-2 py-0.5 text-[10px] font-bold text-accent-foreground">
                  {active.unread}
                </span>
              )}
            </div>
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="flex-1 space-y-3 overflow-y-auto p-4 dash-scroll">
                {loadingMsgs ? (
                  <div className="space-y-3">
                    <div className="dash-loading-pulse h-[60px] rounded-lg bg-border/50" />
                    <div className="dash-loading-pulse h-20 rounded-lg bg-border/50" />
                    <div className="dash-loading-pulse h-[50px] rounded-lg bg-border/50" />
                    <div className="dash-loading-pulse h-[70px] rounded-lg bg-border/50" />
                  </div>
                ) : messages.length === 0 ? (
                  <div className="dash-empty">
                    <div className="dash-empty-icon">
                      <Inbox size={32} />
                    </div>
                    <div className="dash-empty-text">
                      <p className="font-medium">No messages in this chat</p>
                      <p className="text-sm text-muted">This conversation has no messages.</p>
                    </div>
                  </div>
                ) : (
                  <>
                    {[...messages].reverse().map((m) => (
                      <div key={m.id} className={`flex ${m.out ? "justify-end" : "justify-start"}`}>
                        <div
                          className={`dash-chat-bubble rounded-xl border border-border p-4 ${m.out ? "outgoing" : "incoming"}`}
                        >
                          {!m.out && m.from && (
                            <div className="mb-0.5 text-[11px] font-semibold opacity-70">{m.from}</div>
                          )}
                          <div className="break-words">{m.text || "(empty)"}</div>
                          <div className="dash-chat-timestamp dash-mono">
                            {formatDate(m.date)}
                            {m.out && <span className="ml-1 opacity-70">\u2713</span>}
                          </div>
                        </div>
                      </div>
                    ))}
                    <div ref={messagesEndRef} />
                  </>
                )}
              </div>
              <div
                className="flex items-center gap-2 border-t border-border px-4 py-3 text-xs text-muted"
                role="status"
              >
                <Inbox size={14} />
                Message sending not available in the dashboard viewer
              </div>
            </div>
          </div>
        ) : (
          <div className="hidden items-center justify-center rounded-xl border border-border bg-surface lg:flex">
            <div className="dash-empty">
              <div className="dash-empty-icon">
                <MessageSquare size={32} />
              </div>
              <div className="dash-empty-text">
                <p className="font-medium">Select a chat</p>
                <p className="text-sm text-muted">Choose a conversation from the list to view messages.</p>
              </div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

export const MessagesView = React.memo(MessagesViewInner);
