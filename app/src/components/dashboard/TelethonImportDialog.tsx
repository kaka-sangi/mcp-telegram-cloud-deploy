import {
  AlertDialog,
  Banner,
  Blockquote,
  Button,
  Card,
  CodeBlock,
  MetadataList,
  MetadataListItem,
  StatusDot,
  Switch,
  TextArea,
  TextInput,
} from "@astryxdesign/core";
import { ArrowRightLeft, Info, Upload } from "lucide-react";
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

  const onConvert = async () => {
    setBusy("convert");
    setError(null);
    setSuccess(null);
    setPreview(null);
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

  return (
    <div className="space-y-6 max-w-4xl">
      {/* Header */}
      <div>
        <h1 className="text-2xl font-bold tracking-tight">Session Bridge</h1>
        <p className="mt-1 text-sm text-muted">Offline Telethon StringSession → GramJS conversion and secure import</p>
      </div>

      {/* Error banner */}
      {error ? (
        <Banner
          status="error"
          title="Operation failed"
          description={error}
          isDismissable
          onDismiss={() => setError(null)}
        />
      ) : null}

      {/* Success banner */}
      {success ? (
        <Banner
          status="success"
          title="Session imported"
          description={success}
          isDismissable
          onDismiss={() => setSuccess(null)}
        />
      ) : null}

      {/* Explainer — what the bridge does and why two phases */}
      <Card padding={6}>
        <div className="flex items-start gap-3">
          <Info size={20} className="mt-0.5 shrink-0 text-info" />
          <div className="space-y-3">
            <h2 className="text-lg font-semibold">How the Session Bridge works</h2>
            <Blockquote>
              Telethon (Python) and GramJS (TypeScript) both implement the MTProto protocol, but their StringSession
              binary layouts are incompatible. A session exported from one cannot be loaded by the other without format
              translation.
            </Blockquote>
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
      </Card>

      {/* Step 1 — Paste & Convert */}
      <Card padding={6}>
        <h3 className="mb-1 text-sm font-semibold uppercase tracking-wider text-muted">
          Step 1 — Paste session string
        </h3>
        <p className="mb-4 text-xs text-muted">
          Paste a Telethon StringSession (or a raw GramJS session string) to inspect and convert it.
        </p>
        <TextArea
          label="Session string"
          value={rawPaste}
          onChange={(v) => setRawPaste(v)}
          placeholder="1BVtsO… or Telethon session…"
          rows={5}
          isDisabled={busy !== null}
          hasSpellCheck={false}
          width="100%"
        />
        <div className="mt-4">
          <Button
            label="Convert Telethon → GramJS"
            icon={<ArrowRightLeft size={16} />}
            variant="secondary"
            isDisabled={!rawPaste.trim() || busy !== null}
            isLoading={busy === "convert"}
            onClick={onConvert}
          />
        </div>
      </Card>

      {/* Step 2 — Conversion result preview */}
      {preview ? (
        <Card padding={6}>
          <div className="mb-4 flex items-center justify-between">
            <h3 className="text-sm font-semibold uppercase tracking-wider text-muted">Step 2 — Conversion result</h3>
            <StatusDot variant="warning" label="Converted — not yet imported" />
          </div>
          <MetadataList columns={2} label={{ position: "start" }}>
            <MetadataListItem label="Datacenter">
              <span className="dash-mono font-semibold">{preview.dcId}</span>
            </MetadataListItem>
            <MetadataListItem label="Server address">
              <span className="dash-mono text-sm">{preview.serverAddress}</span>
            </MetadataListItem>
            <MetadataListItem label="Port">
              <span className="dash-mono">{preview.port}</span>
            </MetadataListItem>
            <MetadataListItem label="Auth key length">
              <span className="dash-mono">{preview.keyLength} bytes</span>
            </MetadataListItem>
          </MetadataList>
          <div className="mt-5">
            <p className="mb-2 text-xs font-medium text-muted">Converted GramJS session string</p>
            <CodeBlock
              code={preview.sessionString}
              language="text"
              hasCopyButton
              hasLineNumbers={false}
              width="100%"
              container="section"
            />
          </div>
        </Card>
      ) : null}

      {/* Step 3 — Import */}
      {preview ? (
        <Card padding={6}>
          <h3 className="mb-4 text-sm font-semibold uppercase tracking-wider text-muted">Step 3 — Import session</h3>
          <div className="space-y-4">
            <TextInput
              label="Label (optional)"
              value={label}
              onChange={(v) => setLabel(v)}
              placeholder="work / backup / personal"
              isDisabled={busy !== null}
              width="100%"
            />
            <Switch
              label="Import as primary session"
              description="Replaces the OAuth primary session for this dashboard user"
              value={asPrimary}
              onChange={(v) => setAsPrimary(v)}
              isDisabled={busy !== null}
            />
            <div className="pt-2">
              <Button
                label="Import session"
                icon={<Upload size={16} />}
                variant="primary"
                isDisabled={busy !== null}
                isLoading={busy === "import"}
                onClick={handleImportStart}
              />
            </div>
          </div>
        </Card>
      ) : null}

      {/* DC reference card */}
      <Card variant="muted" padding={5}>
        <h3 className="mb-3 text-sm font-semibold uppercase tracking-wider text-muted">
          Telegram datacenter reference
        </h3>
        <p className="mb-4 text-xs text-muted">
          Telegram MTProto servers are distributed across five primary datacenters. The DC detected in your session
          above should match one of these entries:
        </p>
        <MetadataList columns={1} label={{ position: "start" }}>
          <MetadataListItem label="DC 1">
            <span className="dash-mono">149.154.175.50</span>
            <span className="ml-2 text-muted">— Miami, FL (US)</span>
          </MetadataListItem>
          <MetadataListItem label="DC 2">
            <span className="dash-mono">149.154.167.51</span>
            <span className="ml-2 text-muted">— Amsterdam (NL)</span>
          </MetadataListItem>
          <MetadataListItem label="DC 3">
            <span className="dash-mono">149.154.175.100</span>
            <span className="ml-2 text-muted">— Miami, FL (US)</span>
          </MetadataListItem>
          <MetadataListItem label="DC 4">
            <span className="dash-mono">149.154.167.91</span>
            <span className="ml-2 text-muted">— Amsterdam (NL)</span>
          </MetadataListItem>
          <MetadataListItem label="DC 5">
            <span className="dash-mono">91.108.56.151</span>
            <span className="ml-2 text-muted">— Singapore (SG)</span>
          </MetadataListItem>
        </MetadataList>
        <div className="mt-3 rounded-lg border border-border/60 bg-bg/30 px-3 py-2 text-xs text-muted">
          Session strings pass through an internal decoder that validates the auth key length and binary layout. Unset
          or zero-length auth keys are rejected at the conversion stage.
        </div>
      </Card>

      {/* Primary-import confirmation dialog — replaces bare confirm() */}
      <AlertDialog
        isOpen={alertOpen}
        onOpenChange={setAlertOpen}
        title="Import as primary session?"
        description="This will REPLACE the current OAuth primary session string for this dashboard user. The existing primary session will be overwritten and any MCP clients using the old session may need to re-authenticate. Secondary accounts are unaffected."
        actionLabel="Import as Primary"
        actionVariant="destructive"
        cancelLabel="Cancel"
        onAction={async () => {
          await onImport();
          setAlertOpen(false);
        }}
      />
    </div>
  );
}

export default TelethonImportDialog;
