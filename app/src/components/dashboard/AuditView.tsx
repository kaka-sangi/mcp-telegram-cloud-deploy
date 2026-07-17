import { ClipboardList, RefreshCw, Search } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { type AuditRow, getAuditLogs } from "../../dashboard/api-client";

type ResultFilter = "all" | "ok" | "denied" | "error";

function resultBadgeClass(result: string): string {
  if (result === "ok") return "dash-badge text-accent bg-accent/10";
  if (result.startsWith("denied")) return "dash-badge text-warning bg-warning/10";
  return "dash-badge text-danger bg-danger/10";
}

export function AuditView() {
  const [rows, setRows] = useState<AuditRow[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [resultFilter, setResultFilter] = useState<ResultFilter>("all");
  const [searchQuery, setSearchQuery] = useState("");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getAuditLogs(100);
      setRows(list);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () =>
      rows.filter((r) => {
        if (
          resultFilter !== "all" &&
          r.result !== resultFilter &&
          !(resultFilter === "error" && r.result !== "ok" && !r.result.startsWith("denied"))
        )
          return false;
        if (searchQuery) {
          const q = searchQuery.toLowerCase();
          return (
            r.tool_name.toLowerCase().includes(q) ||
            r.args_summary.toLowerCase().includes(q) ||
            r.user_id.toLowerCase().includes(q) ||
            false
          );
        }
        return true;
      }),
    [rows, resultFilter, searchQuery],
  );

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="dash-card dash-loading-pulse">
            <div className="h-4 bg-[var(--dash-surface-2,#1e293b)] rounded w-3/4 mb-3" />
            <div className="h-3 bg-[var(--dash-surface-2,#1e293b)] rounded w-1/2" />
          </div>
        ))}
      </div>
    );
  }

  if (error) {
    return (
      <div className="bg-[var(--dash-danger-soft,rgba(244,63,94,0.12))] border border-[var(--dash-danger,#f43f5e)]/30 text-[var(--dash-danger,#f43f5e)] px-4 py-3 rounded-lg text-sm">
        {error}
      </div>
    );
  }

  const FILTERS: { value: ResultFilter; label: string }[] = [
    { value: "all", label: "All" },
    { value: "ok", label: "OK" },
    { value: "denied", label: "Denied" },
    { value: "error", label: "Errors" },
  ];

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-[var(--dash-text,#f8fafc)]">Audit Logs</h1>
        <p className="text-sm text-[var(--dash-text-muted,#64748b)] mt-1">Operation history for the control plane</p>
      </div>

      <div className="dash-separator-strong" />

      {/* Toolbar */}
      <div className="flex flex-wrap items-center gap-3">
        {/* Search */}
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Search
            size={14}
            className="absolute left-3 top-1/2 -translate-y-1/2 text-[var(--dash-text-muted,#64748b)]"
          />
          <input
            className="dash-input pl-9"
            type="text"
            placeholder="Search actions, details…"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
          />
        </div>

        {/* Filter tabs */}
        <div className="flex gap-1 bg-[var(--dash-surface,#111827)] rounded-lg p-0.5 border border-[var(--dash-border,rgba(148,163,184,0.20))]">
          {FILTERS.map((f) => (
            <button
              type="button"
              key={f.value}
              className={[
                "px-3 py-1.5 rounded-md text-xs font-medium transition-colors",
                resultFilter === f.value
                  ? "bg-[var(--dash-accent-soft,rgba(34,197,94,0.12))] text-[var(--dash-accent,#22c55e)]"
                  : "text-[var(--dash-text-muted,#64748b)] hover:text-[var(--dash-text,#f8fafc)]",
              ].join(" ")}
              onClick={() => setResultFilter(f.value)}
            >
              {f.label}
            </button>
          ))}
        </div>

        <button className="dash-btn-ghost" onClick={load} title="Refresh">
          <RefreshCw size={14} />
          <span className="ml-1.5 text-xs">Refresh</span>
        </button>
      </div>

      {/* Table */}
      {filtered.length === 0 ? (
        <div className="dash-empty">
          <div className="dash-empty-icon">
            <ClipboardList size={36} />
          </div>
          <div className="dash-empty-text">
            {rows.length === 0
              ? "No audit logs yet. Start using the control plane to see operations here."
              : "No logs match your filter."}
          </div>
        </div>
      ) : (
        <div className="rounded-xl border border-border bg-surface overflow-hidden">
          <table className="dash-table">
            <thead className="border-b border-[var(--color-border,#E8F1F64D)]">
              <tr>
                <th>Tool</th>
                <th>Result</th>
                <th>Args</th>
                <th>User</th>
                <th>Date</th>
              </tr>
            </thead>
            <tbody>
              {filtered.map((r) => (
                <tr key={r.id} className="border-b border-border px-4 py-3">
                  <td className="px-4 py-3">
                    <span className="font-mono text-xs text-[var(--dash-text,#f8fafc)]">{r.tool_name}</span>
                  </td>
                  <td className="px-4 py-3">
                    <span className={resultBadgeClass(r.result)}>{r.result}</span>
                  </td>
                  <td className="px-4 py-3 text-sm text-[var(--dash-text-secondary,#cbd5e1)] max-w-xs truncate">
                    {r.args_summary ?? "—"}
                  </td>
                  <td className="px-4 py-3 text-xs text-[var(--dash-text-muted,#64748b)]">{r.user_id ?? "—"}</td>
                  <td className="px-4 py-3 text-xs text-[var(--dash-text-muted,#64748b)] whitespace-nowrap">
                    {r.created_at ? new Date(r.created_at).toLocaleString() : "—"}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
