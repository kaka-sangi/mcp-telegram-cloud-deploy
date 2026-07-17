import { Badge, Banner, Card, ProgressBar, Spinner, StatusDot, Switch } from "@astryxdesign/core";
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

  // Group tools by action category (delete-, revoke-, set-, toggle-, edit-, clear-)
  const groups = useMemo(() => {
    const map = new Map<string, string[]>();
    for (const name of catalog) {
      const m = name.match(/^telegram-([^-]+)/);
      const prefix = m?.[1] ?? "other";
      const group = map.get(prefix);
      if (group) {
        group.push(name);
      } else {
        map.set(prefix, [name]);
      }
    }
    return [...map.entries()];
  }, [catalog]);

  const toggle = async (next: boolean) => {
    setBusy(true);
    setError(null);
    setFlash(null);
    // NOT optimistic — wait for API confirmation before updating state
    try {
      const res = await patchSettings(next);
      // Only update local state from the server response
      setActive(res.enabled);
      setToday(res.todayCount);
      setLimit(res.dailyLimit);
      setFlash(res.enabled ? "Destructive tools enabled." : "Destructive tools disabled.");
      onChanged?.(res);
    } catch (e) {
      // Show the raw error message — never rewrite or swallow
      setError((e as Error).message || "Save failed");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold">Settings</h1>
        <p className="text-sm text-muted">Destructive tool access, quotas, and safety controls</p>
      </div>

      {/* Error banner — raw message from API failure */}
      {error ? (
        <Banner status="error" title="Save failed" description={error} isDismissable onDismiss={() => setError(null)} />
      ) : null}

      {/* Success banner — brief confirmation */}
      {flash ? <Banner status="success" title={flash} isDismissable onDismiss={() => setFlash(null)} /> : null}

      {/* Irreversible-action warning banner */}
      <Banner
        status="warning"
        title="Irreversible actions"
        description="These tools permanently delete, revoke, and modify Telegram data. Every invocation is written to the audit log alongside the calling MCP client identity. Disable this toggle when only read/send tools are needed."
        isDismissable
      />

      {/* Main card: toggle + quota */}
      <Card padding={6}>
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            {active ? (
              <Shield className="mt-0.5 text-warning" size={22} />
            ) : (
              <ShieldOff className="mt-0.5 text-muted" size={22} />
            )}
            <div>
              <h2 className="text-lg font-semibold">Destructive tools</h2>
              <p className="mt-1 max-w-xl text-sm text-muted">
                Server-default OFF. When enabled, MCP clients may run irreversible actions (delete, revoke, permission
                changes). Every attempt is written to the audit log.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-3">
            {busy ? (
              <Spinner size="sm" />
            ) : (
              <StatusDot
                variant={active ? "warning" : "neutral"}
                label={active ? "Enabled" : "Disabled"}
                isPulsing={active}
              />
            )}
            <Switch
              label="Toggle destructive tools"
              isLabelHidden
              value={active}
              onChange={(v) => void toggle(v)}
              isDisabled={busy}
              isLoading={busy}
            />
          </div>
        </div>

        {/* Quota + safety info side-by-side */}
        <div className="mt-6 grid gap-4 sm:grid-cols-2">
          <div className="rounded-xl border border-border bg-bg/50 p-4">
            <div className="text-xs uppercase tracking-wide text-muted">Today&apos;s destructive calls</div>
            <div className="mt-1 text-2xl font-semibold tabular-nums">{quotaLabel}</div>
            <div className="mt-2">
              {limit > 0 ? (
                <ProgressBar
                  value={today}
                  max={limit}
                  label={`${today} / ${limit} used`}
                  isLabelHidden
                  hasValueLabel
                  variant={quotaPct > 80 ? "warning" : "accent"}
                  formatValueLabel={() => `${quotaPct}%`}
                />
              ) : (
                <ProgressBar isIndeterminate label={`${today} / unlimited`} isLabelHidden variant="neutral" />
              )}
            </div>
          </div>
          <div className="rounded-xl border border-border bg-bg/50 p-4">
            <div className="flex items-center gap-2 text-xs uppercase tracking-wide text-muted">
              <AlertTriangle size={14} className="text-warning" /> Safety
            </div>
            <p className="mt-2 text-sm text-muted">
              Disable when you only need read/send tools. Daily limit is independent of FREE_TIER_LIMIT (configured via{" "}
              <span className="dash-mono">DESTRUCTIVE_DAILY_LIMIT</span> on the server).
            </p>
          </div>
        </div>
      </Card>

      {/* Tool catalog grouped by category */}
      <Card padding={6}>
        <h2 className="mb-1 text-lg font-semibold">Tools gated by this toggle</h2>
        <p className="mb-4 text-sm text-muted">{catalog.length} tools &middot; all share one opt-in bit</p>
        <div className="space-y-3">
          {groups.map(([category, items]) => (
            <div key={category}>
              <h3 className="mb-1.5 text-xs font-semibold uppercase tracking-wider text-muted">{category}</h3>
              <div className="flex flex-wrap gap-1.5">
                {items.map((name) => (
                  <Badge
                    key={name}
                    variant={active ? "warning" : "neutral"}
                    label={name}
                    className="dash-mono text-xs"
                  />
                ))}
              </div>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}

export default SettingsView;
