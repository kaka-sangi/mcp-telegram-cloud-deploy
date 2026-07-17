import type React from "react";
import { useCallback, useEffect, useState } from "react";
import { renderToString } from "react-dom/server";
import { AccessView } from "../components/dashboard/AccessView";
import { AccountsView } from "../components/dashboard/AccountsView";
import { AuditView } from "../components/dashboard/AuditView";
import { MessagesView } from "../components/dashboard/MessagesView";
import { OverviewView } from "../components/dashboard/OverviewView";
import { SettingsView } from "../components/dashboard/SettingsView";
import { type DashView, Shell } from "../components/dashboard/Shell";
import { ImportView } from "../components/dashboard/TelethonImportDialog";
import { type DashboardSession, type DashboardStreamEvent, getAccounts, getSession } from "../dashboard/api-client";
import { dashboardBaseCss } from "../dashboard-theme";
import "../dashboard.css";

export type DashboardPageProps = {
  locale?: string;
  scripts?: readonly string[];
  styles?: readonly string[];
  username?: string;
};

/** Client SPA control plane. */
export default function Dashboard() {
  const [session, setSession] = useState<DashboardSession | null>(null);
  const [view, setView] = useState<DashView>("Overview");
  const [accountCount, setAccountCount] = useState(0);
  const [live, setLive] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const refresh = useCallback(async () => {
    try {
      const s = await getSession();
      setSession(s);
      setError(null);
      try {
        const accounts = await getAccounts();
        setAccountCount(accounts.length);
      } catch {
        /* optional */
      }
    } catch (e) {
      setError((e as Error).message);
    }
  }, []);

  useEffect(() => {
    void refresh();
  }, [refresh]);

  const onStatus = useCallback((ev: DashboardStreamEvent) => {
    setLive(true);
    setSession((prev) =>
      prev
        ? {
            ...prev,
            connected: ev.connected,
            enabled: ev.enabled ?? prev.enabled,
            todayCount: ev.todayCount ?? prev.todayCount,
            dailyLimit: ev.dailyLimit ?? prev.dailyLimit,
          }
        : prev,
    );
    if (typeof ev.accountCount === "number") setAccountCount(ev.accountCount);
  }, []);

  if (error && !session) {
    return (
      <div className="dash-shell flex min-h-screen items-center justify-center p-6">
        <div className="dash-card max-w-md p-6">
          <h1 className="text-xl font-bold">Dashboard unavailable</h1>
          <p className="mt-2 text-sm text-muted">{error}</p>
          <a className="dash-btn dash-btn-primary mt-4 inline-flex" href="/login">
            Go to login
          </a>
        </div>
      </div>
    );
  }

  if (!session) {
    return (
      <div className="dash-shell flex min-h-screen items-center justify-center text-muted">Loading control plane…</div>
    );
  }

  let body: React.ReactNode;
  switch (view) {
    case "Overview":
      body = <OverviewView session={session} accountCount={accountCount} onStatus={onStatus} />;
      break;
    case "Accounts":
      body = (
        <AccountsView
          onChanged={(list) => {
            setAccountCount(list.length);
            void refresh();
          }}
        />
      );
      break;
    case "Messages":
      body = <MessagesView />;
      break;
    case "Import":
      body = <ImportView />;
      break;
    case "Settings":
      body = (
        <SettingsView
          enabled={session.enabled}
          todayCount={session.todayCount}
          dailyLimit={session.dailyLimit}
          {...(session.destructiveTools ? { tools: session.destructiveTools } : {})}
          onChanged={(next) => setSession((s) => (s ? { ...s, ...next } : s))}
        />
      );
      break;
    case "Audit":
      body = <AuditView />;
      break;
    case "Access":
      body = <AccessView session={session} />;
      break;
    default:
      body = <div className="text-muted">Unknown view</div>;
  }

  return (
    <Shell
      accountHandle={session.username}
      connected={session.connected}
      view={view}
      onNavigate={setView}
      accountCount={accountCount}
      live={live}
    >
      {body}
    </Shell>
  );
}

/** SSR host document: empty root + island scripts (dashboard SPA hydrates client-side). */
export function render(props: DashboardPageProps = {}): string {
  const scripts = props.scripts ?? [];
  const styles = props.styles ?? [];
  const html = renderToString(
    <html lang={props.locale ?? "en"} data-astryx-theme="gothic" data-color-mode="dark" style={{ colorScheme: "dark" }}>
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="robots" content="noindex, nofollow" />
        <title>Gram Control — Dashboard</title>
        <link rel="icon" href="/icon.svg" type="image/svg+xml" />
        <style dangerouslySetInnerHTML={{ __html: dashboardBaseCss }} />
        {styles.map((href) => (
          <link key={href} rel="stylesheet" href={href} />
        ))}
      </head>
      <body style={{ margin: 0, background: "#020617", color: "#F8FAFC" }}>
        <div id="dashboard-root">
          <div style={{ minHeight: "100vh", display: "grid", placeItems: "center", fontFamily: "system-ui" }}>
            Loading dashboard…
          </div>
        </div>
        {scripts.map((src) => (
          <script key={src} type="module" src={src} defer />
        ))}
      </body>
    </html>,
  );
  return `<!DOCTYPE html>${html}`;
}
