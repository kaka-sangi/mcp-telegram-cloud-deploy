import type { BadgeVariant } from "@astryxdesign/core";
import {
  Badge,
  Button,
  EmptyState,
  proportional,
  SegmentedControl,
  SegmentedControlItem,
  Table,
  TextInput,
  Timestamp,
} from "@astryxdesign/core";
import { ClipboardList, RefreshCw, Search } from "lucide-react";
import React, { useCallback, useEffect, useMemo, useState } from "react";
import { type AuditRow, getAuditLogs } from "../../dashboard/api-client";

/** Row type for Astryx Table — needs index signature for `Table<T extends Record<string, unknown>>`. */
type AuditTableRow = AuditRow & Record<string, unknown>;

type ResultFilter = "all" | "ok" | "denied" | "error";

function resultBadgeVariant(result: string): BadgeVariant {
  if (result === "ok") return "success";
  if (result.startsWith("denied")) return "warning";
  return "error";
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
      setRows(await getAuditLogs(150));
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
        if (resultFilter !== "all") {
          if (resultFilter === "ok" && r.result !== "ok") return false;
          if (resultFilter === "denied" && !r.result.startsWith("denied")) return false;
          if (resultFilter === "error" && (r.result === "ok" || r.result.startsWith("denied"))) return false;
        }
        if (searchQuery && !r.tool_name.toLowerCase().includes(searchQuery.toLowerCase())) return false;
        return true;
      }),
    [rows, resultFilter, searchQuery],
  );

  const tableRows: AuditTableRow[] = filtered.map((r) => ({ ...r }));

  return (
    <div className="space-y-6">
      {/* ── Header ──────────────────────────────────────────── */}
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold">Audit logs</h1>
          <p className="text-sm text-muted">Destructive tool attempts — allowed and denied</p>
        </div>
        <Button label="Refresh" variant="ghost" icon={<RefreshCw size={16} />} onClick={() => void load()} />
      </div>

      {/* ── Error banner ────────────────────────────────────── */}
      {error ? (
        <div className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>
      ) : null}

      {/* ── Filters — visible once loaded ───────────────────── */}
      {!loading && !error ? (
        <div className="flex flex-wrap items-center gap-3">
          <SegmentedControl
            value={resultFilter}
            onChange={(v) => setResultFilter(v as ResultFilter)}
            label="Result filter"
            size="sm"
          >
            <SegmentedControlItem value="all" label="All" />
            <SegmentedControlItem value="ok" label="OK" />
            <SegmentedControlItem value="denied" label="Denied" />
            <SegmentedControlItem value="error" label="Error" />
          </SegmentedControl>
          <TextInput
            label="Search tools"
            isLabelHidden
            placeholder="Search by tool name…"
            value={searchQuery}
            onChange={setSearchQuery}
            startIcon={<Search size={16} />}
            hasClear
            size="sm"
            width="240px"
          />
        </div>
      ) : null}

      {/* ── Content card (hidden on error — banner replaces it) ── */}
      {!error ? (
        <div className="dash-card overflow-hidden">
          {loading ? (
            <div className="p-6 text-muted">Loading audit trail…</div>
          ) : (
            <>
              <div className="px-4 pb-2 pt-3">
                <p className="text-sm text-muted">
                  Showing {filtered.length} of {rows.length} row{rows.length !== 1 ? "s" : ""}
                </p>
              </div>
              {filtered.length === 0 ? (
                <div className="px-4 pb-4 pt-0">
                  <EmptyState
                    title={rows.length === 0 ? "No audit rows yet" : "No rows match your filter"}
                    description={
                      rows.length === 0
                        ? "No destructive tool attempts have been recorded yet."
                        : "Try adjusting the result filter or search query above."
                    }
                    icon={<ClipboardList size={24} />}
                    isCompact
                    actions={
                      rows.length > 0
                        ? [
                            <Button
                              key="clear"
                              label="Clear filters"
                              variant="ghost"
                              onClick={() => {
                                setResultFilter("all");
                                setSearchQuery("");
                              }}
                            />,
                          ]
                        : undefined
                    }
                  />
                </div>
              ) : (
                <Table<AuditTableRow>
                  data={tableRows}
                  columns={[
                    {
                      key: "created_at",
                      header: "When",
                      width: proportional(2),
                      renderCell: (row) => <Timestamp value={row.created_at} format="auto" />,
                    },
                    {
                      key: "tool_name",
                      header: "Tool",
                      width: proportional(2),
                      renderCell: (row) => <span className="dash-mono text-xs">{row.tool_name}</span>,
                    },
                    {
                      key: "args_summary",
                      header: "Args",
                      width: proportional(3),
                      renderCell: (row) => (
                        <span className="max-w-xs truncate text-muted" title={row.args_summary}>
                          {row.args_summary || "\u2014"}
                        </span>
                      ),
                    },
                    {
                      key: "result",
                      header: "Result",
                      width: proportional(1),
                      renderCell: (row) => <Badge variant={resultBadgeVariant(row.result)} label={row.result} />,
                    },
                  ]}
                  density="compact"
                  dividers="rows"
                  hasHover
                  textOverflow="truncate"
                />
              )}
            </>
          )}
        </div>
      ) : null}
    </div>
  );
}

export default AuditView;
