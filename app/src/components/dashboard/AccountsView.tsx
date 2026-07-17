import { AlertDialog, Badge, Banner, Button, EmptyState, StatusDot } from "@astryxdesign/core";
import { Edit3, Loader2, LogOut, Plus, RefreshCw, Trash2, UserRound, Wifi } from "lucide-react";
import React, { Fragment, useCallback, useEffect, useState } from "react";
import {
  createAddAccountLink,
  type DashboardAccount,
  getAccounts,
  removeAccount,
  switchAccount,
} from "../../dashboard/api-client";
import { AccountEditDialog } from "./AccountEditDialog";
import { AddAccountDialog } from "./AddAccountDialog";

export type AccountsViewProps = {
  onChanged?: (accounts: DashboardAccount[]) => void;
};

type RemoveTarget = {
  account: DashboardAccount;
  label: string;
};

function AccountsViewInner({ onChanged }: AccountsViewProps = {}) {
  const [accounts, setAccounts] = useState<DashboardAccount[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [busyId, setBusyId] = useState<number | "add" | null>(null);

  // Add account dialog
  const [dialogOpen, setDialogOpen] = useState(false);
  const [addUrl, setAddUrl] = useState<string | null>(null);
  const [expiresIn, setExpiresIn] = useState<number | null>(null);
  const [addLabel, setAddLabel] = useState("");

  // Remove confirmation
  const [removeTarget, setRemoveTarget] = useState<RemoveTarget | null>(null);
  const [removing, setRemoving] = useState(false);

  // Edit dialog
  const [editAccount, setEditAccount] = useState<DashboardAccount | null>(null);
  const [editOpen, setEditOpen] = useState(false);

  const applyAccounts = useCallback(
    (list: DashboardAccount[]) => {
      setAccounts(list);
      onChanged?.(list);
    },
    [onChanged],
  );

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await getAccounts();
      applyAccounts(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to load accounts");
    } finally {
      setLoading(false);
    }
  }, [applyAccounts]);

  useEffect(() => {
    void load();
  }, [load]);

  const openAddDialog = async (label?: string) => {
    setBusyId("add");
    setError(null);
    try {
      const res = await createAddAccountLink(label?.trim() || undefined);
      setAddUrl(res.url);
      setExpiresIn(res.expiresInSeconds);
      setDialogOpen(true);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Failed to create add-account link");
    } finally {
      setBusyId(null);
    }
  };

  const handleSwitch = async (account: DashboardAccount) => {
    if (account.isActive) return;
    setBusyId(account.accountId);
    setError(null);
    try {
      const list = await switchAccount(String(account.accountId));
      applyAccounts(list);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Switch failed");
    } finally {
      setBusyId(null);
    }
  };

  const handleRemoveConfirm = async () => {
    if (!removeTarget) return;
    setRemoving(true);
    setError(null);
    try {
      const list = await removeAccount(removeTarget.account.accountId);
      applyAccounts(list);
      setRemoveTarget(null);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Remove failed");
    } finally {
      setRemoving(false);
    }
  };

  const handleEditSaved = (list: DashboardAccount[]) => {
    applyAccounts(list);
    setEditOpen(false);
    setEditAccount(null);
  };

  const busy = (id: number) => busyId === id;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight">Accounts</h1>
          <p className="mt-1 text-sm text-muted">Switch active Telegram identity or link another session</p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <Button
            label="Refresh"
            variant="ghost"
            icon={loading ? <Loader2 size={16} className="animate-spin" /> : <RefreshCw size={16} />}
            isDisabled={loading}
            onClick={() => void load()}
          />
          <Button
            label="Add account"
            variant="primary"
            icon={busyId === "add" ? <Loader2 size={16} className="animate-spin" /> : <Plus size={16} />}
            isDisabled={busyId === "add"}
            onClick={() => void openAddDialog(addLabel)}
          />
        </div>
      </div>

      {/* New-account label / quick-create */}
      <div className="dash-card p-4">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-end">
          <div className="flex-1">
            <label
              htmlFor="account-label"
              className="mb-1 block text-xs font-medium uppercase tracking-wide text-muted"
            >
              Optional label for new account
            </label>
            <input
              id="account-label"
              className="dash-input w-full"
              value={addLabel}
              onChange={(e) => setAddLabel(e.target.value)}
              placeholder="e.g. work, secondary"
              maxLength={64}
              aria-label="Label for new account"
            />
          </div>
          <Button
            label="Generate link"
            variant="ghost"
            isDisabled={busyId === "add"}
            onClick={() => void openAddDialog(addLabel)}
          />
        </div>
      </div>

      {/* Error banner */}
      {error ? (
        <Banner
          status="error"
          title="Failed to load accounts"
          description={error}
          endContent={<Button label="Retry" variant="ghost" onClick={() => void load()} />}
        />
      ) : null}

      {/* Loading state */}
      {loading ? (
        <div className="grid grid-cols-1 gap-3 lg:grid-cols-2">
          {[1, 2, 3].map((i) => (
            <div key={i} className="dash-card p-4">
              <div className="space-y-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex-1 space-y-2">
                    <div
                      className="dash-loading-pulse"
                      style={{ width: "12rem", height: "1.25rem", borderRadius: "0.375rem" }}
                    />
                    <div
                      className="dash-loading-pulse"
                      style={{ width: "8rem", height: "0.75rem", borderRadius: "0.25rem" }}
                    />
                  </div>
                  <div
                    className="dash-loading-pulse"
                    style={{ width: "2.25rem", height: "2.25rem", borderRadius: "9999px" }}
                  />
                </div>
                <div className="flex gap-2">
                  <div
                    className="dash-loading-pulse"
                    style={{ width: "5rem", height: "2.25rem", borderRadius: "0.75rem" }}
                  />
                  <div
                    className="dash-loading-pulse"
                    style={{ width: "4rem", height: "2.25rem", borderRadius: "0.75rem" }}
                  />
                  <div
                    className="dash-loading-pulse"
                    style={{ width: "5rem", height: "2.25rem", borderRadius: "0.75rem" }}
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      ) : accounts.length === 0 ? (
        <div className="dash-card p-6">
          <EmptyState
            title="No linked accounts yet"
            description="Add a Telegram account to get started."
            icon={<UserRound size={28} />}
            actions={
              <Button
                label="Link first account"
                variant="primary"
                icon={<Plus size={16} />}
                onClick={() => void openAddDialog(addLabel)}
              />
            }
          />
        </div>
      ) : (
        accounts.map((account, idx) => {
          const isBusy = busy(account.accountId);
          const displayName = account.label || `Account #${account.accountId}`;
          return (
            <Fragment key={account.accountId}>
              {idx > 0 && <div className="dash-separator my-5" />}
              <div
                className={
                  "dash-card dash-card-hover p-5" +
                  (account.isActive ? " ring-1 ring-inset ring-[var(--dash-accent,#6366F1)]/50" : "") +
                  (account.isPrimary
                    ? " border-l-[3px] border-l-[var(--dash-accent,#6366F1)] bg-[var(--dash-accent,#6366F1)]/[0.04]"
                    : "")
                }
              >
                {/* Account identity row */}
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="truncate text-base font-semibold">{displayName}</h3>
                      {account.isPrimary ? <Badge variant="purple" label="Primary" /> : null}
                      {account.isActive ? <Badge variant="success" label="Active" /> : null}
                    </div>
                    <p className="mt-1 dash-mono text-xs text-muted">tg:{account.telegramUserId}</p>
                    <p className="mt-0.5 dash-mono text-[11px] text-muted/80">id:{account.accountId}</p>
                    {account.hasProxy ? (
                      <div className="mt-1.5 flex items-center gap-1.5">
                        <Badge variant="info" icon={<Wifi size={12} />} label="Proxy" />
                        <span className="text-[11px] text-muted/70">Configured</span>
                      </div>
                    ) : null}
                  </div>
                  <StatusDot
                    variant={account.isActive ? "success" : "neutral"}
                    label={account.isActive ? "Connected" : "Inactive"}
                    isPulsing={account.isActive}
                    tooltip={account.isActive ? "Active Telegram session" : "Not the active session"}
                  />
                </div>

                {/* Separator */}
                <div className="dash-separator my-4" />

                {/* Action buttons */}
                <div className="flex flex-wrap gap-2">
                  <Button
                    label={account.isActive ? "In use" : "Switch"}
                    variant={account.isActive ? "ghost" : "primary"}
                    icon={isBusy ? <Loader2 size={14} className="animate-spin" /> : <LogOut size={14} />}
                    isDisabled={account.isActive || isBusy}
                    onClick={() => void handleSwitch(account)}
                  />
                  <Button
                    label="Edit"
                    variant="secondary"
                    icon={<Edit3 size={14} />}
                    isDisabled={isBusy}
                    onClick={() => {
                      setEditAccount(account);
                      setEditOpen(true);
                    }}
                  />
                  <Button
                    label="Remove"
                    variant="destructive"
                    icon={<Trash2 size={14} />}
                    isDisabled={account.isPrimary || isBusy}
                    {...(account.isPrimary ? { tooltip: "Primary account cannot be removed" } : {})}
                    onClick={() =>
                      setRemoveTarget({
                        account,
                        label: displayName,
                      })
                    }
                  />
                </div>
              </div>
            </Fragment>
          );
        })
      )}

      {/* Remove confirmation dialog */}
      <AlertDialog
        isOpen={removeTarget !== null}
        onOpenChange={(v) => {
          if (!v) setRemoveTarget(null);
        }}
        title={`Remove account ${removeTarget?.label ?? ""}?`}
        description={`This will unlink the Telegram account ${removeTarget?.account.telegramUserId ?? ""}. The account will no longer be accessible through this control plane.`}
        actionLabel={removing ? "Removing\u2026" : "Remove"}
        actionVariant="destructive"
        isActionLoading={removing}
        onAction={() => void handleRemoveConfirm()}
      />

      {/* Add account dialog */}
      <AddAccountDialog
        open={dialogOpen}
        onOpenChange={setDialogOpen}
        url={addUrl}
        expiresInSeconds={expiresIn}
        initialLabel={addLabel}
        onRecreate={(label) => {
          setAddLabel(label);
          void openAddDialog(label);
        }}
      />

      {/* Edit account dialog */}
      <AccountEditDialog
        open={editOpen}
        onOpenChange={(v) => {
          setEditOpen(v);
          if (!v) setEditAccount(null);
        }}
        account={editAccount}
        onSaved={handleEditSaved}
      />
    </div>
  );
}

export const AccountsView = React.memo(AccountsViewInner);
export default AccountsView;
