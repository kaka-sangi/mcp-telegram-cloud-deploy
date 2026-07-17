import { AlertCircle, ArrowRightLeft, Check, CheckCircle, Copy, Info, Upload, X } from "lucide-react";
import React, { useState } from "react";
import { type ConvertResult, convertTelethonSession, importSession } from "../../dashboard/api-client";

export function TelethonImportDialog() {
  return <ImportView />;
}

export function ImportView() {
  const [rawPaste, setRawPaste] = useState("");
  const [label, setLabel] = useState("");
  const [asPrimary, setAsPrimary] = useState(false);
  const [preview, setPreview] = useState<ConvertResult | null>(null);
  const [busy, setBusy] = useState<"convert" | "import" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState<string | null>(null);
  const [alertOpen, setAlertOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [showFullSession, setShowFullSession] = useState(false);

  const onConvert = async () => {
    setBusy("convert");
    setError(null);
    setSuccess(null);
    setPreview(null);
    setShowFullSession(false);
    try {
      const res = await convertTelethonSession(rawPaste);
      setPreview(res);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const onImport = async () => {
    if (!preview) return;
    setBusy("import");
    setError(null);
    setSuccess(null);
    try {
      const res = await importSession({
        sessionString: preview.sessionString,
        ...(label.trim() ? { label: label.trim() } : {}),
        asPrimary,
      });
      setSuccess(
        res.mode === "primary"
          ? `Primary imported · telegram id ${res.telegramUserId ?? "?"}${res.username ? ` @${res.username}` : ""}`
          : `Secondary #${res.accountId} · telegram id ${res.telegramUserId ?? "?"}${res.username ? ` @${res.username}` : ""}`,
      );
      setPreview(null);
      setRawPaste("");
      setLabel("");
      setAsPrimary(false);
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setBusy(null);
    }
  };

  const handleImportStart = () => {
    if (asPrimary) {
      setAlertOpen(true);
    } else {
      void onImport();
    }
  };

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(preview!.sessionString);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {}
  };

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Session Bridge</h1>
        <p className="mt-1 text-sm text-muted">Offline Telethon StringSession → GramJS conversion and secure import</p>
      </div>

      {/* Security warning */}
      <div className="flex items-start gap-3 rounded-xl border border-warning/30 bg-warning/10 p-4">
        <AlertCircle size={18} className="mt-0.5 shrink-0 text-warning" />
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-warning">
            Session strings are password-equivalent — never share them
          </p>
          <p className="mt-0.5 text-sm text-warning/80">
            A session string grants full access to the Telegram account it belongs to. Treat it like a password.
          </p>
        </div>
      </div>

      {/* Error banner */}
      {error ? (
        <div className="flex items-start gap-3 rounded-xl border border-danger/30 bg-danger/10 p-4">
          <AlertCircle size={18} className="mt-0.5 shrink-0 text-danger" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-danger">Operation failed</p>
            <p className="mt-0.5 text-sm text-danger/80">{error}</p>
          </div>
          <button
            onClick={() => setError(null)}
            className="shrink-0 rounded-lg p-1 text-danger/60 hover:text-danger hover:bg-danger/10 transition-colors"
            aria-label="Dismiss"
          >
            <X size={16} />
          </button>
        </div>
      ) : null}

      {/* Success banner */}
      {success ? (
        <div className="flex items-start gap-3 rounded-xl border border-accent/30 bg-accent/10 p-4">
          <CheckCircle size={18} className="mt-0.5 shrink-0 text-accent" />
          <div className="flex-1 min-w-0">
            <p className="text-sm font-semibold text-accent">Session imported</p>
            <p className="mt-0.5 text-sm text-accent/80">{success}</p>
          </div>
          <button
            onClick={() => setSuccess(null)}
            className="shrink-0 rounded-lg p-1 text-accent/60 hover:text-accent hover:bg-accent/10 transition-colors"
            aria-label="Dismiss"
          >
            <X size={16} />
          </button>
        </div>
      ) : null}

      {/* Explainer — what the bridge does and why two phases */}
      <div className="dash-card p-6">
        <div className="flex items-start gap-3">
          <Info size={20} className="mt-0.5 shrink-0 text-info" />
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">How the Session Bridge works</h2>
            <blockquote className="border-l-4 border-border pl-4 italic text-sm text-muted">
              Telethon (Python) and GramJS (TypeScript) both implement the MTProto protocol, but their StringSession
              binary layouts are incompatible. A session exported from one cannot be loaded by the other without format
              translation.
            </blockquote>
            <p className="text-sm text-muted">
              This bridge performs a purely <strong>offline</strong> conversion: your session string is decoded, its
              binary layout reinterpreted from the Telethon format to the GramJS format, and the result re-encoded. No
              Telegram network call is made during conversion; the converted session is not persisted until you click
              <em> Import</em>.
            </p>
            <p className="text-sm text-muted">
              The two-phase flow (Convert → Inspect → Import) lets you verify the decoded metadata before persisting.
              Importing as <strong>primary</strong> replaces the current OAuth session string for this dashboard user;{" "}
              <strong>secondary</strong> accounts are additive and manageable from the Accounts view.
            </p>
          </div>
        </div>
      </div>

      {/* Step 1 — Paste & Convert */}
      <div className="dash-card p-6">
        <h3 className="mb-1 text-sm font-semibold uppercase tracking-wider text-muted">
          Step 1 — Paste session string
        </h3>
        <p className="mb-4 text-xs text-muted">
          Paste a Telethon StringSession (or a raw GramJS session string) to inspect and convert it.
        </p>
        <div className="dash-form-group">
          <label className="dash-label">Session string</label>
          <textarea
            className="dash-input w-full border border-[var(--color-border,#E8F1F64D)]"
            value={rawPaste}
            onChange={(e) => setRawPaste(e.target.value)}
            placeholder="1BVtsO… or Telethon session…"
            rows={5}
            disabled={busy !== null}
            spellCheck={false}
          />
        </div>
        <div className="mt-4">
          <button
            className={`dash-btn dash-btn-primary ${busy === "convert" ? "dash-loading-pulse" : ""}`}
            onClick={onConvert}
            disabled={!rawPaste.trim() || busy !== null}
          >
            <ArrowRightLeft size={16} />
            {busy === "convert" ? "Converting…" : "Convert Telethon → GramJS"}
          </button>
        </div>
      </div>
      {preview ? <div className="dash-separator" /> : null}

      {/* Step 2 — Conversion result preview */}
      {preview ? (
        <div className="dash-card p-6">
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">Step 2 — Conversion result</h3>
            <span className="flex items-center gap-1.5 text-xs text-warning">
              <span className="dash-status-dot flood" />
              Converted — not yet imported
            </span>
          </div>
          <dl className="grid grid-cols-2 gap-x-6 gap-y-3">
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted">Datacenter</dt>
              <dd>
                <span className="dash-mono font-semibold">{preview.dcId}</span>
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted">Server address</dt>
              <dd>
                <span className="dash-mono text-sm">{preview.serverAddress}</span>
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted">Port</dt>
              <dd>
                <span className="dash-mono">{preview.port}</span>
              </dd>
            </div>
            <div className="flex flex-col gap-0.5">
              <dt className="text-xs text-muted">Auth key length</dt>
              <dd>
                <span className="dash-mono">{preview.keyLength} bytes</span>
              </dd>
            </div>
          </dl>
          <div className="mt-5">
            <div className="dash-form-group">
              <label className="dash-label">Converted GramJS session string</label>
              <div className="space-y-2">
                <div className="relative">
                  <pre className="dash-mono text-xs bg-surface-2/50 border border-border/20 rounded-lg p-3 overflow-x-auto">
                    <code>
                      {showFullSession
                        ? preview.sessionString
                        : preview.sessionString.length > 16
                          ? preview.sessionString.slice(0, 8) + "\u2026" + preview.sessionString.slice(-8)
                          : preview.sessionString}
                    </code>
                  </pre>
                  {showFullSession ? (
                    <button
                      onClick={handleCopy}
                      className="absolute top-2 right-2 rounded-md p-1.5 text-muted hover:text-text hover:bg-surface-2 transition-colors"
                      aria-label="Copy session string"
                    >
                      {copied ? <Check size={14} /> : <Copy size={14} />}
                    </button>
                  ) : null}
                </div>
                <div className="flex gap-2">
                  <button className="dash-btn dash-btn-ghost text-xs" onClick={() => setShowFullSession((v) => !v)}>
                    {showFullSession ? "Hide" : "Show"}
                  </button>
                  <button
                    className="dash-btn dash-btn-ghost text-xs"
                    onClick={handleCopy}
                    aria-label="Copy session string"
                  >
                    {copied ? <Check size={14} /> : <Copy size={14} />}
                    {copied ? "Copied" : "Copy"}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      ) : null}
      {preview ? <div className="dash-separator" /> : null}

      {/* Step 3 — Import */}
      {preview ? (
        <div className="dash-card p-6">
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">Step 3 — Import session</h3>
          <div className="space-y-4">
            <div className="dash-form-group">
              <label className="dash-label">Label (optional)</label>
              <input
                className="dash-input w-full border border-[var(--color-border,#E8F1F64D)]"
                type="text"
                value={label}
                onChange={(e) => setLabel(e.target.value)}
                placeholder="work / backup / personal"
                disabled={busy !== null}
              />
            </div>
            <div className="flex items-center justify-between gap-4">
              <div>
                <span className="text-sm font-medium">Import as primary session</span>
                <p className="text-xs text-muted">Replaces the OAuth primary session for this dashboard user</p>
              </div>
              <button
                className="dash-toggle shrink-0"
                data-on={asPrimary ? "true" : "false"}
                onClick={() => setAsPrimary(!asPrimary)}
                disabled={busy !== null}
                aria-label="Toggle primary session"
              />
            </div>
            <div className="pt-2">
              <button
                className={`dash-btn dash-btn-danger ${busy === "import" ? "dash-loading-pulse" : ""}`}
                onClick={handleImportStart}
                disabled={busy !== null}
              >
                <Upload size={16} />
                {busy === "import" ? "Importing…" : "Import session"}
              </button>
            </div>
          </div>
        </div>
      ) : null}

      {/* DC reference card */}
      <div className="dash-card p-5 opacity-80">
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">
          Telegram datacenter reference
        </h3>
        <p className="mb-4 text-xs text-muted">
          Telegram MTProto servers are distributed across five primary datacenters. The DC detected in your session
          above should match one of these entries:
        </p>
        <dl className="space-y-2">
          <div className="flex items-center gap-2">
            <dt className="text-xs text-muted shrink-0 w-12">DC 1</dt>
            <dd>
              <span className="dash-mono">149.154.175.50</span>
              <span className="ml-2 text-muted">— Miami, FL (US)</span>
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="text-xs text-muted shrink-0 w-12">DC 2</dt>
            <dd>
              <span className="dash-mono">149.154.167.51</span>
              <span className="ml-2 text-muted">— Amsterdam (NL)</span>
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="text-xs text-muted shrink-0 w-12">DC 3</dt>
            <dd>
              <span className="dash-mono">149.154.175.100</span>
              <span className="ml-2 text-muted">— Miami, FL (US)</span>
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="text-xs text-muted shrink-0 w-12">DC 4</dt>
            <dd>
              <span className="dash-mono">149.154.167.91</span>
              <span className="ml-2 text-muted">— Amsterdam (NL)</span>
            </dd>
          </div>
          <div className="flex items-center gap-2">
            <dt className="text-xs text-muted shrink-0 w-12">DC 5</dt>
            <dd>
              <span className="dash-mono">91.108.56.151</span>
              <span className="ml-2 text-muted">— Singapore (SG)</span>
            </dd>
          </div>
        </dl>
        <div className="mt-3 rounded-lg border border-border/60 bg-bg/30 px-3 py-2 text-xs text-muted">
          Session strings pass through an internal decoder that validates the auth key length and binary layout. Unset
          or zero-length auth keys are rejected at the conversion stage.
        </div>
      </div>

      {/* Primary-import confirmation dialog — replaces bare confirm() */}
      {alertOpen && (
        <div className="dash-dialog-overlay" onClick={() => setAlertOpen(false)}>
          <div className="dash-dialog max-w-md" onClick={(e) => e.stopPropagation()}>
            <div className="dash-dialog-header">
              <h2 className="dash-dialog-title">Import as primary session?</h2>
              <button className="dash-dialog-close" onClick={() => setAlertOpen(false)} aria-label="Close">
                <svg
                  xmlns="http://www.w3.org/2000/svg"
                  width="18"
                  height="18"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                >
                  <path d="M18 6 6 18" />
                  <path d="m6 6 12 12" />
                </svg>
              </button>
            </div>
            <div className="dash-dialog-body">
              <p className="text-sm text-muted">
                This will REPLACE the current OAuth primary session string for this dashboard user. The existing primary
                session will be overwritten and any MCP clients using the old session may need to re-authenticate.
                Secondary accounts are unaffected.
              </p>
            </div>
            <div className="dash-dialog-footer">
              <button className="dash-btn" onClick={() => setAlertOpen(false)}>
                Cancel
              </button>
              <button
                className="dash-btn dash-btn-danger"
                onClick={async () => {
                  await onImport();
                  setAlertOpen(false);
                }}
              >
                Import as Primary
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

export default TelethonImportDialog;
