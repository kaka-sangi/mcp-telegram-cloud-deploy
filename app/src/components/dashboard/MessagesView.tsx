import {
  Badge,
  Banner,
  ChatLayout,
  ChatMessage,
  ChatMessageBubble,
  ChatMessageList,
  ChatMessageMetadata,
  EmptyState,
  IconButton,
  List,
  ListItem,
  Skeleton,
} from "@astryxdesign/core";
import { Inbox, MessageSquare, RefreshCw } from "lucide-react";
import React, { useEffect, useRef, useState } from "react";
import { type DashboardChat, type DashboardMessage, getChats, getMessages } from "../../dashboard/api-client";

export function MessagesView() {
  const [chats, setChats] = useState<DashboardChat[]>([]);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [messages, setMessages] = useState<DashboardMessage[]>([]);
  const [loadingChats, setLoadingChats] = useState(true);
  const [loadingMsgs, setLoadingMsgs] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const loadChats = async () => {
    setLoadingChats(true);
    setError(null);
    try {
      const list = await getChats(50);
      setChats(list);
      // If previously selected chat disappeared from the list, deselect
      if (activeId && !list.some((c) => c.id === activeId)) {
        setActiveId(null);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoadingChats(false);
    }
  };

  useEffect(() => {
    void loadChats();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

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

  return (
    <div className="flex h-full flex-col gap-4">
      <div>
        <h1 className="text-2xl font-bold">Messages</h1>
        <p className="text-sm text-muted">Realtime-ready dialog browser for the active Telegram account</p>
      </div>

      {error ? (
        <Banner
          status="error"
          title="Failed to load"
          description={error}
          isDismissable
          onDismiss={() => setError(null)}
        />
      ) : null}

      <div className="grid min-h-[520px] flex-1 grid-cols-1 gap-4 lg:grid-cols-[320px_1fr]">
        {/* Chat list — left pane */}
        <div className="flex flex-col overflow-hidden rounded-xl border border-border">
          <div className="flex items-center justify-between border-b border-border px-4 py-3">
            <span className="text-sm font-semibold">Chats</span>
            <IconButton
              label="Refresh chats"
              icon={<RefreshCw size={16} />}
              onClick={() => void loadChats()}
              variant="ghost"
            />
          </div>
          <div className="flex-1 overflow-y-auto dash-scroll">
            {loadingChats ? (
              <div className="space-y-2 p-3">
                <Skeleton height={48} radius={2} />
                <Skeleton height={48} radius={2} index={1} />
                <Skeleton height={48} radius={2} index={2} />
                <Skeleton height={48} radius={2} index={3} />
              </div>
            ) : chats.length === 0 ? (
              <div className="p-4">
                <EmptyState title="No chats" description="Connect a session first." isCompact />
              </div>
            ) : (
              <List hasDividers>
                {chats.map((chat) => (
                  <ListItem
                    key={chat.id}
                    label={chat.title}
                    description={<Badge variant="neutral" label={chat.type ?? "chat"} />}
                    startContent={
                      <MessageSquare size={16} className={chat.id === activeId ? "text-accent" : "text-muted"} />
                    }
                    endContent={(chat.unread ?? 0) > 0 ? <Badge variant="info" label={chat.unread} /> : undefined}
                    isSelected={chat.id === activeId}
                    onClick={() => setActiveId(chat.id)}
                  />
                ))}
              </List>
            )}
          </div>
        </div>

        {/* Message thread — right pane */}
        {active ? (
          <div className="flex flex-col overflow-hidden rounded-xl border border-border">
            <div className="flex items-center justify-between border-b border-border px-4 py-3">
              <div>
                <div className="font-semibold">{active.title}</div>
                <div className="text-xs text-muted dash-mono">{active.id}</div>
              </div>
              {(active.unread ?? 0) > 0 ? <Badge variant="info" label={active.unread} /> : null}
            </div>
            <ChatLayout
              className="flex-1 min-h-0"
              composer={
                <div className="flex items-center gap-2 px-4 py-3 text-xs text-muted" role="status">
                  <Inbox size={14} />
                  Message sending not available in the dashboard viewer
                </div>
              }
              density="compact"
            >
              <ChatMessageList
                emptyState={
                  <EmptyState
                    title="No messages in this chat"
                    description="This conversation has no messages."
                    isCompact
                  />
                }
              >
                {loadingMsgs ? (
                  <div className="space-y-3 p-4">
                    <Skeleton height={60} radius={2} />
                    <Skeleton height={80} radius={2} index={1} />
                    <Skeleton height={50} radius={2} index={2} />
                    <Skeleton height={70} radius={2} index={3} />
                  </div>
                ) : messages.length === 0 ? null : (
                  <>
                    {[...messages].reverse().map((m) => (
                      <ChatMessage key={m.id} sender={m.out ? "user" : "assistant"}>
                        <ChatMessageBubble
                          name={m.from}
                          metadata={
                            <ChatMessageMetadata
                              timestamp={formatDate(m.date)}
                              {...(m.out ? { status: "sent" as const } : {})}
                            />
                          }
                        >
                          {m.text || "(empty)"}
                        </ChatMessageBubble>
                      </ChatMessage>
                    ))}
                    <div ref={messagesEndRef} />
                  </>
                )}
              </ChatMessageList>
            </ChatLayout>
          </div>
        ) : (
          <div className="flex items-center justify-center rounded-xl border border-border">
            <EmptyState
              title="Select a chat"
              description="Choose a conversation from the list to view messages."
              icon={<MessageSquare size={32} />}
            />
          </div>
        )}
      </div>
    </div>
  );
}

export default MessagesView;
