import {
  Button,
  Dialog,
  FormLayout,
  NumberInput,
  SegmentedControl,
  SegmentedControlItem,
  TextInput,
} from "@astryxdesign/core";
import React, { useEffect, useState } from "react";
import {
  type DashboardAccount,
  type MtProxy,
  type SocksProxy,
  type TelegramProxy,
  updateAccount,
} from "../../dashboard/api-client";

export type AccountEditDialogProps = {
  open: boolean;
  onOpenChange: (v: boolean) => void;
  account: DashboardAccount | null;
  onSaved: (accounts: DashboardAccount[]) => void;
};

type ProxyKind = "unchanged" | "none" | "socks" | "mtproxy";

const PROXY_KINDS: { value: ProxyKind; label: string }[] = [
  { value: "unchanged", label: "Keep proxy" },
  { value: "none", label: "No proxy" },
  { value: "socks", label: "SOCKS4/5" },
  { value: "mtproxy", label: "MTProxy" },
];

function AccountEditDialogInner({ open, onOpenChange, account, onSaved }: AccountEditDialogProps) {
  const [label, setLabel] = useState("");
  const [proxyKind, setProxyKind] = useState<ProxyKind>("unchanged");
  const [socksType, setSocksType] = useState<4 | 5>(5);
  const [socksIp, setSocksIp] = useState("");
  const [socksPort, setSocksPort] = useState(1080);
  const [socksUser, setSocksUser] = useState("");
  const [socksPass, setSocksPass] = useState("");
  const [mtIp, setMtIp] = useState("");
  const [mtPort, setMtPort] = useState(443);
  const [mtSecret, setMtSecret] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (open && account) {
      setLabel(account.label ?? "");
      setProxyKind("unchanged");
      setSocksType(5);
      setSocksIp("");
      setSocksPort(1080);
      setSocksUser("");
      setSocksPass("");
      setMtIp("");
      setMtPort(443);
      setMtSecret("");
      setError(null);
      setSaving(false);
    }
  }, [open, account]);

  const buildProxy = (): TelegramProxy | null | undefined => {
    if (proxyKind === "unchanged") return undefined;
    if (proxyKind === "none") return null;

    if (proxyKind === "socks") {
      return {
        ip: socksIp.trim(),
        port: socksPort,
        socksType,
        ...(socksUser.trim() ? { username: socksUser.trim() } : {}),
        ...(socksPass.trim() ? { password: socksPass.trim() } : {}),
      } satisfies SocksProxy;
    }

    // mtproxy
    return {
      ip: mtIp.trim(),
      port: mtPort,
      secret: mtSecret.trim(),
      MTProxy: true,
    } satisfies MtProxy;
  };

  const isValid = (): boolean => {
    if (proxyKind === "unchanged" || proxyKind === "none") return true;
    if (proxyKind === "socks") {
      if (!socksIp.trim()) return false;
      if (socksPort < 1 || socksPort > 65535 || !Number.isInteger(socksPort)) return false;
    }
    if (proxyKind === "mtproxy") {
      if (!mtIp.trim()) return false;
      if (mtPort < 1 || mtPort > 65535 || !Number.isInteger(mtPort)) return false;
      if (!mtSecret.trim()) return false;
    }
    return true;
  };

  const handleSave = async () => {
    if (!account || !isValid()) return;
    setSaving(true);
    setError(null);
    try {
      const proxy = buildProxy();
      const input: Parameters<typeof updateAccount>[1] = {};
      const trimmedLabel = label.trim();
      if (trimmedLabel !== (account.label ?? "")) {
        input.label = trimmedLabel || null;
      }
      if (proxy !== undefined) {
        input.proxy = proxy;
      }
      // Only call if something actually changed
      if ("label" in input || "proxy" in input) {
        const list = await updateAccount(account.accountId, input);
        onSaved(list);
      }
      onOpenChange(false);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to update account");
    } finally {
      setSaving(false);
    }
  };

  return (
    <Dialog isOpen={open} onOpenChange={onOpenChange} purpose="form">
      <div className="flex flex-col gap-6 p-6" style={{ minWidth: 400 }}>
        <div>
          <h2 className="text-lg font-semibold tracking-tight">
            Edit account{account ? `: ${account.label ?? `#${account.accountId}`}` : ""}
          </h2>
          <p className="mt-1 text-sm text-muted dash-mono">tg:{account?.telegramUserId ?? ""}</p>
        </div>

        <FormLayout direction="vertical">
          <TextInput
            label="Label"
            value={label}
            onChange={(v) => setLabel(v)}
            placeholder="Display name for this account"
            isOptional
          />
        </FormLayout>

        <div>
          <label className="mb-2 block text-xs font-medium uppercase tracking-wide text-muted">
            Proxy configuration
          </label>
          {account?.hasProxy && proxyKind === "unchanged" ? (
            <p className="mb-2 text-xs text-muted">
              Account has a proxy configured. Select a proxy type below to change or remove it.
            </p>
          ) : null}
          <SegmentedControl
            value={proxyKind}
            onChange={(v) => setProxyKind(v as ProxyKind)}
            label="Proxy type"
            layout="fill"
          >
            {PROXY_KINDS.map((k) => (
              <SegmentedControlItem key={k.value} value={k.value} label={k.label} />
            ))}
          </SegmentedControl>
        </div>

        {proxyKind === "socks" ? (
          <div className="rounded-xl border border-border bg-bg/50 p-4">
            <FormLayout direction="vertical">
              <div className="flex gap-3">
                <SegmentedControl
                  value={String(socksType)}
                  onChange={(v) => setSocksType(v === "4" ? 4 : 5)}
                  label="SOCKS version"
                  layout="fill"
                >
                  <SegmentedControlItem value="4" label="SOCKS4" />
                  <SegmentedControlItem value="5" label="SOCKS5" />
                </SegmentedControl>
                <TextInput
                  label="IP / hostname"
                  value={socksIp}
                  onChange={(v) => setSocksIp(v)}
                  placeholder="127.0.0.1"
                  isRequired
                />
                <NumberInput
                  label="Port"
                  value={socksPort}
                  onChange={(v) => setSocksPort(v ?? 1080)}
                  min={1}
                  max={65535}
                  isRequired
                />
              </div>
              <div className="flex gap-3">
                <TextInput
                  label="Username"
                  value={socksUser}
                  onChange={(v) => setSocksUser(v)}
                  placeholder="optional"
                  isOptional
                />
                <TextInput
                  label="Password"
                  type="password"
                  value={socksPass}
                  onChange={(v) => setSocksPass(v)}
                  placeholder="optional"
                  isOptional
                />
              </div>
            </FormLayout>
          </div>
        ) : null}

        {proxyKind === "mtproxy" ? (
          <div className="rounded-xl border border-border bg-bg/50 p-4">
            <FormLayout direction="vertical">
              <div className="flex gap-3">
                <TextInput
                  label="IP / hostname"
                  value={mtIp}
                  onChange={(v) => setMtIp(v)}
                  placeholder="proxy.example.com"
                  isRequired
                />
                <NumberInput
                  label="Port"
                  value={mtPort}
                  onChange={(v) => setMtPort(v ?? 443)}
                  min={1}
                  max={65535}
                  isRequired
                />
              </div>
              <TextInput
                label="Secret"
                value={mtSecret}
                onChange={(v) => setMtSecret(v)}
                placeholder="MTProxy secret (hex or base64)"
                isRequired
              />
            </FormLayout>
          </div>
        ) : null}

        {error ? (
          <div className="rounded-xl border border-danger/40 bg-danger/10 px-4 py-3 text-sm text-danger">{error}</div>
        ) : null}

        <div className="flex justify-end gap-2">
          <Button label="Cancel" variant="ghost" isDisabled={saving} onClick={() => onOpenChange(false)} />
          <Button
            label={saving ? "Savingâ€¦" : "Save"}
            variant="primary"
            isLoading={saving}
            isDisabled={!isValid()}
            onClick={() => void handleSave()}
          />
        </div>
      </div>
    </Dialog>
  );
}

export const AccountEditDialog = React.memo(AccountEditDialogInner);
export default AccountEditDialog;
