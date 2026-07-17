import { KeyRound, Link2, Lock, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import {
  type AccessTokenInfo,
  type DashboardSession,
  getAccess,
  revokeAllTokens,
  revokeToken,
} from "../../dashboard/api-client";

export function AccessView({ session }: { session: DashboardSession }) {
  const [browserOrigin, setBrowserOrigin] = useState<string | null>(null);
  const [originMatch, setOriginMatch] = useState<boolean | null>(null);
  const [tokens, setTokens] = useState<AccessTokenInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [revokeTargetId, setRevokeTargetId] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);
  const [revokeAllOpen, setRevokeAllOpen] = useState(false);
  const [revokingAll, setRevokingAll] = useState(false);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  const selectedToken = revokeTargetId ? tokens.find((t) => t.id === revokeTargetId) : null;

  /* CSRF diagnostic */
  useEffect(() => {
    const origin = window.location.origin;
    setBrowserOrigin(origin);
    if (session.issuerOrigin) {
      setOriginMatch(origin.startsWith(session.issuerOrigin));
    }
  }, [session.issuerOrigin]);

  const loadTokens = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getAccess();
      setTokens(data.tokens);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTokens();
  }, [loadTokens]);

  const handleRevokeConfirm = async () => {
    if (!revokeTargetId) return;
    setRevoking(true);
    try {
      const list = await revokeToken(revokeTargetId);
      setTokens(list);
      setSuccessMsg("Token revoked.");
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRevoking(false);
      setRevokeTargetId(null);
    }
  };

  const handleRevokeAllConfirm = async () => {
    setRevokingAll(true);
    try {
      const result = await revokeAllTokens();
      setTokens(result.tokens);
      setSuccessMsg(`All ${result.revoked} token(s) revoked.`);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setRevokingAll(false);
      setRevokeAllOpen(false);
    }
  };

  if (loading) {
    return (
      <div className="space-y-4">
        {[1, 2, 3].map((i) => (
          <div key={i} className="dash-card dash-loading-pulse">
            <div className="h-5 bg-[var(--dash-surface-2,#1e293b)] rounded w-2/3 mb-3" />
            <div className="h-3 bg-[var(--dash-surface-2,#1e293b)] rounded w-1/3" />
          </div>
        ))}
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Header */}
      <div>
        <h1 className="text-xl font-semibold text-[var(--dash-text,#f8fafc)]">Access Management</h1>
        <p className="text-sm text-[var(--dash-text-muted,#64748b)] mt-1">OAuth tokens &amp; connected MCP clients</p>
      </div>

      <div className="dash-separator-strong" />

      {/* Success / Error */}
      {successMsg && (
        <div className="bg-[var(--dash-accent-soft,rgba(34,197,94,0.12))] border border-[var(--dash-success,#22c55e)]/30 text-[var(--dash-success,#22c55e)] px-4 py-2.5 rounded-lg text-sm flex items-center gap-2">
          <span>✓</span> {successMsg}
          <button
            className="ml-auto text-[var(--dash-text-muted,#64748b)] hover:text-[var(--dash-text,#f8fafc)]"
            onClick={() => setSuccessMsg(null)}
          >
            ×
          </button>
        </div>
      )}
      {error && (
        <div className="bg-[var(--dash-danger-soft,rgba(244,63,94,0.12))] border border-[var(--dash-danger,#f43f5e)]/30 text-[var(--dash-danger,#f43f5e)] px-4 py-2.5 rounded-lg text-sm">
          {error}
        </div>
      )}

      {/* CSRF Diagnostic */}
      {browserOrigin && originMatch === false && (
        <div className="bg-[var(--dash-warning-soft,rgba(245,158,11,0.12))] border border-[var(--dash-warning,#f59e0b)]/30 text-[var(--dash-warning,#f59e0b)] px-4 py-3 rounded-lg text-sm">
          <div className="font-medium mb-1">⚠ CSRF Warning</div>
          <div className="text-xs">
            Browser origin{" "}
            <code className="dash-mono font-mono bg-[var(--dash-surface-2,#1e293b)] px-1 py-0.5 rounded">
              {browserOrigin}
            </code>{" "}
            does not match the configured issuer origin. You may be behind a reverse proxy without proper host headers.
          </div>
        </div>
      )}

      {/* Revoke All button */}
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2 text-sm text-[var(--dash-text-muted,#64748b)]">
          <KeyRound size={14} />
          {tokens.length} active token{tokens.length !== 1 ? "s" : ""}
        </div>
        {tokens.length > 0 && (
          <button className="dash-btn-danger" onClick={() => setRevokeAllOpen(true)}>
            <LogOut size={14} />
            <span className="ml-1.5 text-xs">Revoke All</span>
          </button>
        )}
      </div>

      {/* Token list */}
      {tokens.length === 0 ? (
        <div className="dash-empty">
          <div className="dash-empty-icon">
            <Lock size={36} />
          </div>
          <div className="dash-empty-text">No OAuth tokens yet. Connect an MCP client to create one.</div>
        </div>
      ) : (
        <div className="flex flex-col">
          {tokens.map((t, i) => (
            <React.Fragment key={t.id}>
              <div className="dash-card">
                <div className="flex items-start justify-between gap-4">
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <ShieldCheck size={14} className="text-[var(--dash-accent,#22c55e)]" />
                      <span className="font-medium text-sm text-[var(--dash-text,#f8fafc)]">
                        {t.clientName || "Unknown Client"}
                      </span>
                    </div>
                    <div className="mt-1 text-xs text-[var(--dash-text-muted,#64748b)] dash-mono font-mono">
                      {t.clientId}
                    </div>
                    {t.expiresAt > 0 && (
                      <div className="mt-0.5 text-xs text-[var(--dash-text-muted,#64748b)]">
                        Expires: {new Date(t.expiresAt * 1000).toLocaleDateString()}
                      </div>
                    )}
                  </div>
                  <button
                    className="dash-btn-ghost text-xs text-[var(--dash-danger,#f43f5e)] hover:bg-[var(--dash-danger-soft,rgba(244,63,94,0.12))] flex items-center gap-1"
                    onClick={() => setRevokeTargetId(t.id)}
                  >
                    <Trash2 size={12} />
                    Revoke
                  </button>
                </div>
              </div>
              {i < tokens.length - 1 && <div className="dash-separator" />}
            </React.Fragment>
          ))}
        </div>
      )}

      {/* ── Information cards grid ─────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Browser session card */}
        <div className="dash-card">
          <div className="mb-3 flex items-center gap-2">
            <Lock size={18} className="text-[var(--dash-text-muted,#94A3B8)]" />
            <h2 className="text-sm font-semibold text-[var(--dash-text,#f8fafc)]">Browser session</h2>
          </div>
          <p className="text-sm text-[var(--dash-text-muted,#64748b)]">
            Dashboard routes under <code className="dash-mono text-[var(--dash-text,#f8fafc)]">/my/*</code> require the{" "}
            <code className="dash-mono text-[var(--dash-text,#f8fafc)]">tg_user</code> cookie set after QR/OAuth login,
            plus a matching saved Telegram session on this server.
          </p>
          {session.username && (
            <div className="mt-3 text-sm text-[var(--dash-text-muted,#64748b)]">
              Signed in as <span className="font-semibold text-[var(--dash-text,#f8fafc)]">@{session.username}</span>
            </div>
          )}
          <a className="dash-btn dash-btn-ghost mt-4 inline-flex" href="/login">
            Re-login / QR
          </a>
        </div>

        {/* MCP OAuth tokens context card */}
        <div className="dash-card">
          <div className="mb-3 flex items-center gap-2">
            <KeyRound size={18} className="text-[var(--dash-text-muted,#94A3B8)]" />
            <h2 className="text-sm font-semibold text-[var(--dash-text,#f8fafc)]">MCP OAuth tokens</h2>
          </div>
          <p className="text-sm text-[var(--dash-text-muted,#64748b)]">
            LLM clients use OAuth bearer tokens issued by this host. Token validation is independent of the browser
            cookie. Revoking a token disconnects the primary account binding immediately.
          </p>
          <div className="mt-3 space-y-1 text-sm text-[var(--dash-text-muted,#64748b)]">
            <p>• Read tools: default on</p>
            <p>• Write tools (send/react/draft): default on</p>
            <p>• Destructive tools: opt-in per user at Settings</p>
          </div>
        </div>

        {/* Admin plane card */}
        <div className="dash-card">
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck size={18} className="text-[var(--dash-text-muted,#94A3B8)]" />
            <h2 className="text-sm font-semibold text-[var(--dash-text,#f8fafc)]">Admin plane</h2>
          </div>
          <p className="text-sm text-[var(--dash-text-muted,#64748b)]">
            Operator endpoints under <code className="dash-mono text-[var(--dash-text,#f8fafc)]">/api/*</code> (stats,
            integrity, session import) require{" "}
            <code className="dash-mono text-[var(--dash-text,#f8fafc)]">Authorization: Bearer $ADMIN_TOKEN</code>. Keep
            the token out of the browser SPA.
          </p>
        </div>

        {/* CSRF / issuer context card */}
        <div className="dash-card">
          <div className="mb-3 flex items-center gap-2">
            <Link2 size={18} className="text-[var(--dash-text-muted,#94A3B8)]" />
            <h2 className="text-sm font-semibold text-[var(--dash-text,#f8fafc)]">CSRF / issuer context</h2>
          </div>
          <p className="text-sm text-[var(--dash-text-muted,#64748b)]">
            Mutating browser calls require Origin or Referer to match the server&rsquo;s ISSUER exactly (or
            Sec-Fetch-Site same-origin). The warning above shows whether your current origin matches &mdash; if it
            doesn&rsquo;t, every Save returns a{" "}
            <code className="dash-mono text-[var(--dash-danger,#f43f5e)]">forbidden</code> error.
          </p>
        </div>
      </div>

      {/* Revoke confirmation dialog */}
      {revokeTargetId && selectedToken && (
        <div className="dash-dialog-overlay" onClick={() => setRevokeTargetId(null)}>
          <div className="dash-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "24rem" }}>
            <div className="dash-dialog-header">
              <h2 className="dash-dialog-title">Revoke Token</h2>
              <button className="dash-dialog-close" onClick={() => setRevokeTargetId(null)}>
                ×
              </button>
            </div>
            <div className="dash-dialog-body">
              <p className="text-sm text-[var(--dash-text,#f8fafc)]">
                Revoke token for <strong>{selectedToken.clientName}</strong>?
              </p>
              <p className="text-xs text-[var(--dash-text-muted,#64748b)] mt-2">
                The MCP client using this token will lose access immediately and must re-authenticate.
              </p>
            </div>
            <div className="dash-dialog-footer">
              <button className="dash-btn" onClick={() => setRevokeTargetId(null)}>
                Cancel
              </button>
              <button className="dash-btn-danger" onClick={handleRevokeConfirm} disabled={revoking}>
                {revoking ? "Revoking…" : "Revoke"}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Revoke All confirmation dialog */}
      {revokeAllOpen && (
        <div className="dash-dialog-overlay" onClick={() => setRevokeAllOpen(false)}>
          <div className="dash-dialog" onClick={(e) => e.stopPropagation()} style={{ maxWidth: "24rem" }}>
            <div className="dash-dialog-header">
              <h2 className="dash-dialog-title">Revoke All Tokens</h2>
              <button className="dash-dialog-close" onClick={() => setRevokeAllOpen(false)}>
                ×
              </button>
            </div>
            <div className="dash-dialog-body">
              <p className="text-sm text-[var(--dash-text,#f8fafc)]">
                This will sign out <strong>every connected MCP client</strong>.
              </p>
              <p className="text-xs text-[var(--dash-text-muted,#64748b)] mt-2">
                All {tokens.length} token(s) will be revoked. Clients must re-authenticate individually.
              </p>
            </div>
            <div className="dash-dialog-footer">
              <button className="dash-btn" onClick={() => setRevokeAllOpen(false)}>
                Cancel
              </button>
              <button className="dash-btn-danger" onClick={handleRevokeAllConfirm} disabled={revokingAll}>
                {revokingAll ? "Revoking…" : `Revoke All (${tokens.length})`}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
