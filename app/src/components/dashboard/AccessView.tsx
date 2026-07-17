import {
  AlertDialog,
  Banner,
  Button,
  Card,
  EmptyState,
  Heading,
  IconButton,
  pixel,
  proportional,
  Spinner,
  Table,
  Text,
  Timestamp,
} from "@astryxdesign/core";
import { KeyRound, Link2, Lock, LogOut, ShieldCheck, Trash2 } from "lucide-react";
import React, { useCallback, useEffect, useState } from "react";
import {
  type AccessTokenInfo,
  type DashboardSession,
  getAccess,
  revokeAllTokens,
  revokeToken,
} from "../../dashboard/api-client";

/**
 * Row type for Astryx Table — needs index signature for
 * `Table<T extends Record<string, unknown>>`.
 */
interface TokenRow extends Record<string, unknown> {
  id: string;
  clientId: string;
  clientName: string;
  expiresAt: number;
}

export function AccessView({ session }: { session: DashboardSession }) {
  /* ── CSRF self-diagnostic state ─────────────────────────────── */
  const [browserOrigin, setBrowserOrigin] = useState<string | null>(null);
  const [originMatch, setOriginMatch] = useState<boolean | null>(null);

  /* ── Token list state ───────────────────────────────────────── */
  const [tokens, setTokens] = useState<AccessTokenInfo[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  /* ── Single-revoke confirmation ─────────────────────────────── */
  const [revokeTargetId, setRevokeTargetId] = useState<string | null>(null);
  const [revoking, setRevoking] = useState(false);

  /* ── "Sign out everywhere" confirmation ──────────────────────── */
  const [revokeAllOpen, setRevokeAllOpen] = useState(false);
  const [revokingAll, setRevokingAll] = useState(false);

  /* ── Success / info banner ──────────────────────────────────── */
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  /* ── Derive the selected token from id for the AlertDialog ──── */
  const selectedToken = revokeTargetId ? tokens.find((t) => t.id === revokeTargetId) : null;

  /* ═══════════════════════════════════════════════════════════════
     EFFECTS
     ═══════════════════════════════════════════════════════════════ */

  /* CSRF diagnostic: compare browser origin vs configured ISSUER. */
  useEffect(() => {
    const origin = window.location.origin;
    setBrowserOrigin(origin);
    setOriginMatch(origin === session.issuerOrigin);
  }, [session.issuerOrigin]);

  /* Load live OAuth token list on mount. */
  const loadTokens = useCallback(async () => {
    try {
      setLoading(true);
      setError(null);
      const data = await getAccess();
      setTokens(data.tokens);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load access tokens");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadTokens();
  }, [loadTokens]);

  /* ═══════════════════════════════════════════════════════════════
     HANDLERS
     ═══════════════════════════════════════════════════════════════ */

  const handleRevokeConfirm = async () => {
    if (!revokeTargetId) return;
    setRevoking(true);
    try {
      const remaining = await revokeToken(revokeTargetId);
      setTokens(remaining);
      setRevokeTargetId(null);
      setSuccessMsg("Token revoked successfully.");
    } catch {
      setError("Failed to revoke token.");
    } finally {
      setRevoking(false);
    }
  };

  const handleRevokeAllConfirm = async () => {
    setRevokingAll(true);
    try {
      const result = await revokeAllTokens();
      setTokens(result.tokens);
      setRevokeAllOpen(false);
      setSuccessMsg(`Signed out everywhere: ${result.revoked} token${result.revoked === 1 ? "" : "s"} revoked.`);
    } catch {
      setError("Failed to revoke all tokens.");
    } finally {
      setRevokingAll(false);
    }
  };

  /* Map tokens to Astryx Table rows. */
  const tokenRows: TokenRow[] = tokens.map((t) => ({ ...t }));

  /* ═══════════════════════════════════════════════════════════════
     RENDER
     ═══════════════════════════════════════════════════════════════ */

  return (
    <div className="space-y-6">
      {/* ── Page header ────────────────────────────────────────── */}
      <div>
        <Heading level={1}>Access management</Heading>
        <Text type="supporting">How this browser and MCP clients authenticate</Text>
      </div>

      {/* ── CSRF self-diagnostic banner ────────────────────────── */}
      {browserOrigin !== null && originMatch !== null && (
        <Banner
          status={originMatch ? "success" : "error"}
          title={
            originMatch
              ? "CSRF check: origin matches — saves will work"
              : "CSRF check: origin mismatch — saves will fail"
          }
          description={
            originMatch
              ? `Browser origin matches the server's ISSUER (${browserOrigin}). All mutating requests are properly scoped.`
              : `Your browser is at ${browserOrigin} but the server's ISSUER is configured as ${session.issuerOrigin ?? "(not set)"}. This causes "forbidden" errors on every Save. Ask the operator to set ISSUER to exactly ${browserOrigin}.`
          }
          isDismissable
          container="card"
        />
      )}

      {/* ── Success banner (post-revoke) ──────────────────────── */}
      {successMsg && (
        <Banner
          status="success"
          title={successMsg}
          isDismissable
          onDismiss={() => setSuccessMsg(null)}
          container="card"
        />
      )}

      {/* ── OAuth token management card ────────────────────────── */}
      <Card variant="default" padding={0}>
        <div className="flex items-center justify-between px-4 pb-2 pt-4">
          <div>
            <Heading level={2}>OAuth tokens</Heading>
            <Text type="supporting">Active bearer tokens used by MCP clients to authenticate</Text>
          </div>
          {tokens.length > 0 && (
            <Button
              label="Sign out everywhere"
              variant="destructive"
              icon={<LogOut size={16} />}
              onClick={() => setRevokeAllOpen(true)}
            />
          )}
        </div>

        {loading ? (
          <div className="flex items-center justify-center py-12">
            <Spinner size="lg" label="Loading tokens..." />
          </div>
        ) : error ? (
          <div className="px-4 pb-4">
            <Banner
              status="error"
              title="Failed to load tokens"
              description={error}
              isDismissable
              endContent={<Button label="Retry" variant="ghost" onClick={() => void loadTokens()} />}
            />
          </div>
        ) : tokens.length === 0 ? (
          <div className="px-4 pb-4">
            <EmptyState
              title="No active tokens"
              description="No OAuth tokens have been issued yet. Tokens appear here when MCP clients authenticate via OAuth."
              icon={<KeyRound size={32} />}
              isCompact
            />
          </div>
        ) : (
          <Table<TokenRow>
            data={tokenRows}
            columns={[
              {
                key: "clientName",
                header: "Client",
                width: proportional(3),
                renderCell: (row) => (
                  <div className="flex flex-col">
                    <Text weight="semibold">{row.clientName || row.clientId}</Text>
                    {row.clientName && row.clientId && (
                      <Text type="supporting" size="sm">
                        {row.clientId}
                      </Text>
                    )}
                  </div>
                ),
              },
              {
                key: "expiresAt",
                header: "Expires",
                width: proportional(2),
                renderCell: (row) => <Timestamp value={row.expiresAt} format="date_time" isTimezoneShown />,
              },
              {
                key: "actions",
                header: "",
                width: pixel(64),
                renderCell: (row) => (
                  <IconButton
                    icon={<Trash2 size={14} />}
                    label={`Revoke ${row.clientName || row.clientId}`}
                    variant="ghost"
                    onClick={() => setRevokeTargetId(row.id)}
                  />
                ),
              },
            ]}
            density="compact"
            dividers="rows"
            hasHover
          />
        )}
      </Card>

      {/* ── Information cards grid ─────────────────────────────── */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Browser session card */}
        <Card variant="default" padding={4}>
          <div className="mb-3 flex items-center gap-2">
            <Lock size={18} className="text-accent" />
            <Heading level={3}>Browser session</Heading>
          </div>
          <Text type="body" as="p" color="secondary">
            Dashboard routes under <code className="dash-mono text-text">/my/*</code> require the{" "}
            <code className="dash-mono text-text">tg_user</code> cookie set after QR/OAuth login, plus a matching saved
            Telegram session on this server.
          </Text>
          {session.username && (
            <div className="mt-3">
              <Text type="body" as="p">
                Signed in as{" "}
                <Text weight="semibold" color="primary">
                  @{session.username}
                </Text>
              </Text>
            </div>
          )}
          <a className="dash-btn dash-btn-ghost mt-4 inline-flex" href="/login">
            Re-login / QR
          </a>
        </Card>

        {/* MCP OAuth tokens context card */}
        <Card variant="default" padding={4}>
          <div className="mb-3 flex items-center gap-2">
            <KeyRound size={18} className="text-info" />
            <Heading level={3}>MCP OAuth tokens</Heading>
          </div>
          <Text type="body" as="p" color="secondary">
            LLM clients use OAuth bearer tokens issued by this host. Token validation is independent of the browser
            cookie. Revoking a token disconnects the primary account binding immediately.
          </Text>
          <div className="mt-3 space-y-1">
            <Text type="body" as="p" color="secondary">
              • Read tools: default on
            </Text>
            <Text type="body" as="p" color="secondary">
              • Write tools (send/react/draft): default on
            </Text>
            <Text type="body" as="p" color="secondary">
              • Destructive tools: opt-in per user at Settings
            </Text>
          </div>
        </Card>

        {/* Admin plane card */}
        <Card variant="default" padding={4}>
          <div className="mb-3 flex items-center gap-2">
            <ShieldCheck size={18} className="text-warning" />
            <Heading level={3}>Admin plane</Heading>
          </div>
          <Text type="body" as="p" color="secondary">
            Operator endpoints under <code className="dash-mono text-text">/api/*</code> (stats, integrity, session
            import) require <code className="dash-mono text-text">Authorization: Bearer $ADMIN_TOKEN</code>. Keep the
            token out of the browser SPA.
          </Text>
        </Card>

        {/* CSRF/issuer context card (trimmed — banner does the heavy lifting) */}
        <Card variant="default" padding={4}>
          <div className="mb-3 flex items-center gap-2">
            <Link2 size={18} className="text-accent" />
            <Heading level={3}>CSRF / issuer context</Heading>
          </div>
          <Text type="body" as="p" color="secondary">
            Mutating browser calls require Origin or Referer to match the server&rsquo;s ISSUER exactly (or
            Sec-Fetch-Site same-origin). The banner above shows whether your current origin matches &mdash; if it
            doesn&rsquo;t, every Save returns a <code className="dash-mono text-danger">forbidden</code> error.
          </Text>
        </Card>
      </div>

      {/* ── Single-revoke confirmation dialog ──────────────────── */}
      <AlertDialog
        isOpen={revokeTargetId !== null}
        onOpenChange={(open) => {
          if (!open) setRevokeTargetId(null);
        }}
        title={`Revoke "${selectedToken?.clientName || selectedToken?.clientId || "this token"}"?`}
        description="This will immediately sign the MCP client out. The client will need to re-authenticate to regain access."
        actionLabel="Revoke"
        actionVariant="destructive"
        isActionLoading={revoking}
        onAction={handleRevokeConfirm}
      />

      {/* ── Sign-out-everywhere confirmation dialog ────────────── */}
      <AlertDialog
        isOpen={revokeAllOpen}
        onOpenChange={setRevokeAllOpen}
        title="Sign out everywhere?"
        description={`This will revoke all ${tokens.length} active OAuth token${tokens.length === 1 ? "" : "s"}. Every MCP client connected to this account will be immediately signed out and must re-authenticate.`}
        actionLabel="Sign out everywhere"
        actionVariant="destructive"
        isActionLoading={revokingAll}
        onAction={handleRevokeAllConfirm}
      />
    </div>
  );
}

export default AccessView;
