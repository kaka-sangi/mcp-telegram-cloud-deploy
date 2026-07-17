import { renderToString } from "react-dom/server";
import { LanguageSwitcher } from "../components/LanguageSwitcher.js";
import { Layout } from "../components/Layout.js";
import { createTranslator, getMessages } from "../i18n/index.js";
import { baseCss } from "../theme.js";

export type SettingsProps = {
  locale: string;
  username: string;
  enabled: boolean;
  todayCount: number;
  dailyLimit: number;
  flash?: string;
  scripts?: readonly string[];
};

const DESTRUCTIVE_TOOLS = [
  "telegram-delete-message",
  "telegram-delete-scheduled",
  "telegram-delete-stories",
  "telegram-delete-topic",
  "telegram-delete-fact-check",
  "telegram-clear-drafts",
  "telegram-revoke-invite-link",
  "telegram-toggle-forum-mode",
  "telegram-set-chat-permissions",
  "telegram-set-chat-reactions",
  "telegram-edit-story",
] as const;

const settingsExtraCss = `
.card { max-width: 640px; text-align: start; }
.settings-row { display:flex; justify-content:space-between; gap:12px; padding:12px 0; border-bottom:1px solid rgba(0,0,0,.06); }
.settings-tools { margin: 16px 0 0; padding: 0; list-style: none; display: grid; gap: 8px; }
.settings-tools li { font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; font-size: 12px; padding: 8px 10px; border-radius: 8px; background: #F4F4F7; }
.help { font-size: 14px; color: #707579; line-height: 1.5; margin: 12px 0 20px; }
.nav-link { display:inline-block; margin-top: 16px; }
`;

function SettingsPage(props: SettingsProps) {
  const { locale, username, enabled, todayCount, dailyLimit, flash } = props;
  const t = createTranslator(getMessages(locale));
  const limitDisplay = dailyLimit > 0 ? `${todayCount} / ${dailyLimit}` : `${todayCount} / ∞`;
  const toggleLabel = enabled ? "Disable destructive tools" : "Enable destructive tools";

  return (
    <Layout
      locale={locale}
      title={`${t("common.brandName")} — ${t("settings.title")}`}
      description="Manage destructive-tool access for your Telegram MCP account."
      scripts={props.scripts}
      css={`${baseCss}\n${settingsExtraCss}`}
    >
      <main className="card">
        <header style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 16 }}>
          <div>
            <h1>{t("settings.title")}</h1>
            <p className="muted" style={{ marginTop: 4 }}>{`@${username}`}</p>
          </div>
          <LanguageSwitcher current={locale} label={t("common.languageLabel")} />
        </header>

        {flash ? <div className="flash">{flash}</div> : null}

        <section style={{ marginTop: 24 }}>
          <h2>Destructive tools</h2>
          <div className="settings-row">
            <span>Status</span>
            <span className="muted" style={{ fontVariantNumeric: "tabular-nums" }}>
              {enabled ? "Enabled" : "Disabled"}
            </span>
          </div>
          <div className="settings-row">
            <span>Today&apos;s destructive calls</span>
            <span className="muted" style={{ fontVariantNumeric: "tabular-nums" }}>
              {limitDisplay}
            </span>
          </div>

          <p className="help">
            Controls 11 irreversible MCP tools (delete messages/stories, revoke invites, chat permissions, edit
            story, …). Server-default OFF. Each call is recorded in your{" "}
            <a href="/my/audit">audit log</a>.
          </p>

          <form method="post" action="/my/settings">
            <input type="hidden" name="enabled" value={enabled ? "0" : "1"} />
            <button type="submit" className={enabled ? "destructive" : undefined}>
              {toggleLabel}
            </button>
          </form>

          <h2 style={{ marginTop: 28 }}>Gated tools</h2>
          <ul className="settings-tools">
            {DESTRUCTIVE_TOOLS.map((name) => (
              <li key={name}>{name}</li>
            ))}
          </ul>

          <a className="nav-link" href="/my/audit">
            View audit log →
          </a>
          <a className="nav-link" href="/my/dashboard" style={{ marginLeft: 16 }}>
            Open full dashboard →
          </a>
        </section>
      </main>
    </Layout>
  );
}

export function render(props: SettingsProps): string {
  return `<!DOCTYPE html>${renderToString(<SettingsPage {...props} />)}`;
}
