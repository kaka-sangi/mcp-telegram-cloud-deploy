import { Button, Dialog, IconButton, TextInput } from "@astryxdesign/core";
import { Check, Copy, RefreshCw } from "lucide-react";
import React, { useEffect, useState } from "react";

export type AddAccountDialogProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  url: string | null;
  expiresInSeconds?: number | null;
  initialLabel?: string;
  onRecreate?: (label: string) => void;
};

function AddAccountDialogInner({
  open,
  onOpenChange,
  url,
  expiresInSeconds,
  initialLabel = "",
  onRecreate,
}: AddAccountDialogProps) {
  const [label, setLabel] = useState(initialLabel);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (open) {
      setLabel(initialLabel);
      setCopied(false);
    }
  }, [open, initialLabel]);

  useEffect(() => {
    if (!copied) return;
    const t = window.setTimeout(() => setCopied(false), 1600);
    return () => window.clearTimeout(t);
  }, [copied]);

  const copyUrl = async () => {
    if (!url) return;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = url;
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
      setCopied(true);
    }
  };

  return (
    <Dialog isOpen={open} onOpenChange={onOpenChange} purpose="form">
      <div className="flex flex-col gap-6 p-6">
        <div>
          <h2 className="text-lg font-semibold tracking-tight">Add Telegram account</h2>
          <p className="mt-1 text-sm text-muted">
            Open the link on a device that is logged into Telegram, or scan it as a QR target. Link expires after use or
            timeout.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">Login URL</label>
            <div className="flex gap-2">
              <input
                className="dash-input dash-mono flex-1 text-xs"
                readOnly
                value={url || ""}
                placeholder="Generatingâ€¦"
                aria-label="Login URL"
              />
              <IconButton
                label={copied ? "Copied" : "Copy URL"}
                icon={copied ? <Check size={16} /> : <Copy size={16} />}
                variant="primary"
                isDisabled={!url}
                onClick={() => void copyUrl()}
              />
            </div>
            {typeof expiresInSeconds === "number" ? (
              <p className="mt-2 text-xs text-muted">Expires in ~{Math.max(0, Math.round(expiresInSeconds))}s</p>
            ) : null}
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium uppercase tracking-wide text-muted">
              Optional label Â· recreate link
            </label>
            <div className="flex gap-2">
              <TextInput
                label="Label"
                isLabelHidden
                value={label}
                onChange={(v) => setLabel(v)}
                placeholder="label for new session"
              />
              <Button
                label="Recreate"
                variant="ghost"
                icon={<RefreshCw size={16} />}
                isDisabled={!onRecreate}
                onClick={() => onRecreate?.(label.trim())}
              />
            </div>
          </div>
        </div>

        <div className="flex justify-end">
          <Button label="Done" variant="ghost" onClick={() => onOpenChange(false)} />
        </div>
      </div>
    </Dialog>
  );
}

export const AddAccountDialog = React.memo(AddAccountDialogInner);
export default AddAccountDialog;
