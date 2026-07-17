import { AlertTriangle, Shield, ShieldOff } from "lucide-react";
import React, { useMemo, useState } from "react";
import { patchSettings } from "../../dashboard/api-client";

const DEFAULT_TOOLS = [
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
] as const;

export type SettingsViewProps = {
  enabled: boolean;
  todayCount?: number;
  dailyLimit?: number;
  tools?: string[];
  onChanged?: (next: { enabled: boolean; todayCount: number; dailyLimit: number }) => void;
};

export function SettingsView({ enabled, todayCount = 0, dailyLimit = 0, tools, onChanged }: SettingsViewProps) {
  const [active, setActive] = useState(enabled);
  const [today, setToday] = useState(todayCount);
  const [limit, setLimit] = useState(dailyLimit);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [flash, setFlash] = useState<string | null>(null);

  const catalog = useMemo(() => (tools && tools.length > 0 ? tools : [...DEFAULT_TOOLS]), [tools]);
  const quotaLabel = limit > 0 ? `${today} / ${limit}` : `${today} / unlimited`;
  const quotaPct = limit > 0 ? Math.min(100, Math.round((today / limit) * 100)) : 0;

  // Group tools by action category
  const groups = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const tool of catalog) {
      const prefix = tool.split("-").slice(0, 2).join("-");
      if (!map.has(prefix)) map.set(prefix, []);
      map.get(prefix)?.push(tool);
    }
    return [...map.entries()];
  }, [catalog]);

  const toggle = async (next: boolean) => {
    setBusy(true);
    setError(null);
    try {
      const s = await patchSettings(next);
      setActive(s.enabled);
      setToday(s.todayCount ?? 0);
      setLimit(s.dailyLimit ?? 0);
      setFlash(next ? "Control plane enabled" : "Control plane disabled");
      onChanged?.({
        enabled: s.enabled,
        todayCount: s.todayCount ?? 0,
        dailyLimit: s.dailyLimit ?? 0,
      });
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Page header */}
      <div>
        <h1 className="text-xl font-semibold text-[var(--dash-text,#f8fafc)]">Settings</h1>
        <p className="text-sm text-[var(--dash-text-muted,#64748b)] mt-1">
          Control plane configuration &amp; destructive tool management
        </p>
      </div>

      <div className="dash-separator-strong" />

      {/* Flash message */}
      {flash && (
        <div className="bg-[var(--dash-accent-soft,rgba(34,197,94,0.12))] border border-[var(--dash-success,#22c55e)]/30 text-[var(--dash-success,#22c55e)] px-4 py-2.5 rounded-lg text-sm flex items-center gap-2">
          <span>✓</span> {flash}
          <button
            className="ml-auto text-[var(--dash-text-muted,#64748b)] hover:text-[var(--dash-text,#f8fafc)]"
            onClick={() => setFlash(null)}
          >
            ×
          </button>
        </div>
      )}

      {/* Error */}
      {error && (
        <div className="bg-[var(--dash-danger-soft,rgba(244,63,94,0.12))] border border-[var(--dash-danger,#f43f5e)]/30 text-[var(--dash-danger,#f43f5e)] px-4 py-2.5 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* Enable/Disable toggle */}
      <div className="dash-card">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            {active ? (
              <Shield className="text-[var(--dash-success,#22c55e)]" size={20} />
            ) : (
              <ShieldOff className="text-[var(--dash-text-muted,#64748b)]" size={20} />
            )}
            <div>
              <div className="font-medium text-[var(--dash-text,#f8fafc)]">
                {active ? "Control Plane Active" : "Control Plane Disabled"}
              </div>
              <div className="text-sm text-[var(--dash-text-muted,#64748b)]">
                {active ? "Accepting tool calls from MCP clients" : "All tool calls are rejected"}
              </div>
            </div>
          </div>
          <button
            className="dash-toggle"
            data-on={active ? "true" : "false"}
            onClick={() => toggle(!active)}
            disabled={busy}
            aria-label="Toggle control plane"
          />
        </div>
      </div>
      <div className="dash-separator" />

      {/* Quota */}
      <div className="rounded-xl border border-border bg-bg/50 p-4">
        <h2 className="text-sm font-semibold text-[var(--dash-text,#f8fafc)] mb-3">Today's Usage</h2>
        <div className="flex items-center gap-4 mb-2">
          <span className="text-2xl font-bold text-[var(--dash-text,#f8fafc)]">{quotaLabel}</span>
          {limit > 0 && (
            <span
              className="dash-badge text-[10px] px-2 py-0.5 rounded-full font-medium"
              style={{
                backgroundColor:
                  quotaPct >= 90
                    ? "var(--dash-danger-soft, rgba(244,63,94,0.12))"
                    : quotaPct >= 70
                      ? "var(--dash-warning-soft, rgba(245,158,11,0.12))"
                      : "var(--dash-accent-soft, rgba(34,197,94,0.12))",
                color:
                  quotaPct >= 90
                    ? "var(--dash-danger, #f43f5e)"
                    : quotaPct >= 70
                      ? "var(--dash-warning, #f59e0b)"
                      : "var(--dash-accent, #22c55e)",
              }}
            >
              {quotaPct}%
            </span>
          )}
        </div>
        {limit > 0 && (
          <div className="h-2 rounded-full bg-[var(--dash-surface-2,#1e293b)] overflow-hidden">
            <div
              className="h-full rounded-full transition-all duration-300"
              style={{
                width: `${quotaPct}%`,
                backgroundColor:
                  quotaPct >= 90
                    ? "var(--dash-danger, #f43f5e)"
                    : quotaPct >= 70
                      ? "var(--dash-warning, #f59e0b)"
                      : "var(--dash-accent, #22c55e)",
              }}
            />
          </div>
        )}
      </div>
      <div className="dash-separator" />

      {/* Destructive Tools */}
      <div className="rounded-xl border border-border bg-bg/50 p-4">
        <div className="flex items-center gap-2 mb-4">
          <AlertTriangle size={16} className="text-[var(--dash-warning,#f59e0b)]" />
          <h2 className="text-sm font-semibold text-[var(--dash-text,#f8fafc)]">Destructive Tools</h2>
        </div>
        <p className="text-xs text-[var(--dash-text-muted,#64748b)] mb-4">
          These tools can permanently delete data. {catalog.length} tools registered.
        </p>
        <div className="space-y-3">
          {groups.map(([prefix, tools]) => (
            <div key={prefix}>
              <div className="border-b border-border pb-2 mb-2 text-xs font-semibold uppercase tracking-wider text-muted">
                {prefix}
              </div>
              <div className="flex flex-wrap gap-1.5">
                {tools.map((tool) => (
                  <span key={tool} className="dash-badge text-[11px] px-2 py-1">
                    {tool}
                  </span>
                ))}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default SettingsView;
