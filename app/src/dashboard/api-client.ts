const DASHBOARD_HEADERS = {
  "X-MCP-Dashboard": "1",
} as const;

const FETCH_INIT: RequestInit = {
  credentials: "same-origin",
  headers: DASHBOARD_HEADERS,
};

async function parseJson<T>(res: Response): Promise<T> {
  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(body || `Request failed (${res.status})`);
  }
  return res.json() as Promise<T>;
}

export type DashboardSession = {
  username: string;
  connected: boolean;
  enabled: boolean;
  todayCount: number;
  dailyLimit: number;
  brandName?: string;
  destructiveTools?: string[];
  /** Configured ISSUER origin (scheme+host+port) — used to render a live
   * "expected vs actual browser origin" CSRF self-diagnostic on the Access
   * page without needing server-log access. Non-secret: it's the site's own
   * public URL. `null` only if ISSUER itself fails to parse as an absolute URL. */
  issuerOrigin?: string | null;
};

/** @alias for older dashboard entry */
export type Session = DashboardSession;

export type DashboardSettings = {
  enabled: boolean;
  todayCount: number;
  dailyLimit: number;
};

export type DashboardAccount = {
  accountId: number;
  telegramUserId: string;
  label: string | null;
  isPrimary: boolean;
  isActive: boolean;
  hasProxy: boolean;
  /** ISO datetime, null for primary (primary lives in user_sessions — backfill from created_at) */
  addedAt?: string | null;
  lastUsedAt?: string | null;
};
export type SocksProxy = {
  ip: string;
  port: number;
  socksType: 4 | 5;
  username?: string;
  password?: string;
};
export type MtProxy = {
  ip: string;
  port: number;
  secret: string;
  MTProxy: true;
};
export type TelegramProxy = SocksProxy | MtProxy;

export type DashboardChat = {
  id: string;
  title: string;
  type?: string;
  unread?: number;
};

export type DashboardMessage = {
  id: string;
  text: string;
  from: string;
  date?: string | null;
  out?: boolean;
};

export type AuditRow = {
  id: number;
  user_id: string;
  tool_name: string;
  args_summary: string;
  result: string;
  created_at: string;
};

export type DashboardStreamEvent = {
  connected: boolean;
  username?: string;
  enabled?: boolean;
  todayCount?: number;
  dailyLimit?: number;
  activeAccountId?: number;
  accountCount?: number;
  ts?: number;
};

export type ConvertResult = {
  ok: true;
  sessionString: string;
  dcId: number;
  serverAddress: string;
  port: number;
  keyLength: number;
};

/** One live OAuth token, as surfaced by the Access page. `id` is an opaque
 * per-token reference (never the credential itself) usable with `revokeToken`. */
export type AccessTokenInfo = {
  id: string;
  clientId: string;
  clientName: string;
  expiresAt: number;
};

export async function getSession(): Promise<DashboardSession> {
  const res = await fetch("/my/api/session", FETCH_INIT);
  return parseJson<DashboardSession>(res);
}

export async function patchSettings(enabled: boolean): Promise<DashboardSettings> {
  const res = await fetch("/my/api/settings", {
    ...FETCH_INIT,
    method: "PATCH",
    headers: {
      ...DASHBOARD_HEADERS,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({ enabled }),
  });
  return parseJson<DashboardSettings>(res);
}

export function getStream(): EventSource {
  return new EventSource("/my/api/stream", { withCredentials: true });
}

export async function getChats(limit = 30): Promise<DashboardChat[]> {
  const res = await fetch(`/my/api/chats?limit=${limit}`, FETCH_INIT);
  const data = await parseJson<{ chats: DashboardChat[] }>(res);
  return data.chats ?? [];
}

export async function getMessages(chatId: string, limit = 40): Promise<DashboardMessage[]> {
  const res = await fetch(`/my/api/messages?chatId=${encodeURIComponent(chatId)}&limit=${limit}`, FETCH_INIT);
  const data = await parseJson<{ messages: DashboardMessage[] }>(res);
  return data.messages ?? [];
}

export async function getAccounts(): Promise<DashboardAccount[]> {
  const res = await fetch("/my/api/accounts", FETCH_INIT);
  const data = await parseJson<{ accounts: DashboardAccount[] }>(res);
  return data.accounts ?? [];
}

export async function switchAccount(identifier: string): Promise<DashboardAccount[]> {
  const res = await fetch("/my/api/accounts/switch", {
    ...FETCH_INIT,
    method: "POST",
    headers: { ...DASHBOARD_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ identifier }),
  });
  const data = await parseJson<{ accounts: DashboardAccount[] }>(res);
  return data.accounts ?? [];
}

export async function createAddAccountLink(label?: string): Promise<{ url: string; expiresInSeconds: number }> {
  const res = await fetch("/my/api/accounts/add", {
    ...FETCH_INIT,
    method: "POST",
    headers: { ...DASHBOARD_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ label }),
  });
  return parseJson(res);
}

export async function removeAccount(accountId: number): Promise<DashboardAccount[]> {
  const res = await fetch(`/my/api/accounts/${accountId}`, {
    ...FETCH_INIT,
    method: "DELETE",
  });
  const data = await parseJson<{ accounts: DashboardAccount[] }>(res);
  return data.accounts ?? [];
}

/** Update a secondary account's label and/or proxy. Omit a field to leave it
 * unchanged; pass `proxy: null` to clear an existing proxy (force direct). */
export async function updateAccount(
  accountId: number,
  input: { label?: string | null; proxy?: TelegramProxy | null },
): Promise<DashboardAccount[]> {
  const res = await fetch(`/my/api/accounts/${accountId}`, {
    ...FETCH_INIT,
    method: "PATCH",
    headers: { ...DASHBOARD_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  const data = await parseJson<{ accounts: DashboardAccount[] }>(res);
  return data.accounts ?? [];
}

export async function getAuditLogs(limit = 100): Promise<AuditRow[]> {
  const res = await fetch(`/my/api/audit?limit=${limit}`, FETCH_INIT);
  const data = await parseJson<{ rows: AuditRow[] }>(res);
  return data.rows ?? [];
}

export async function convertTelethonSession(sessionString: string): Promise<ConvertResult> {
  const res = await fetch("/my/api/session/convert", {
    ...FETCH_INIT,
    method: "POST",
    headers: { ...DASHBOARD_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ sessionString }),
  });
  return parseJson(res);
}

export async function importSession(input: {
  sessionString: string;
  label?: string;
  asPrimary?: boolean;
}): Promise<{ ok: boolean; mode?: string; accountId?: number; telegramUserId?: string; username?: string | null }> {
  const res = await fetch("/my/api/session/import", {
    ...FETCH_INIT,
    method: "POST",
    headers: { ...DASHBOARD_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify(input),
  });
  return parseJson(res);
}

/** Access-management page data: current identity + live OAuth token list. */
export async function getAccess(): Promise<{ username: string; tokens: AccessTokenInfo[] }> {
  const res = await fetch("/my/api/access", FETCH_INIT);
  return parseJson(res);
}

/** Revoke a single OAuth token (signs the issuing MCP client out). */
export async function revokeToken(id: string): Promise<AccessTokenInfo[]> {
  const res = await fetch("/my/api/access/revoke", {
    ...FETCH_INIT,
    method: "POST",
    headers: { ...DASHBOARD_HEADERS, "Content-Type": "application/json" },
    body: JSON.stringify({ id }),
  });
  const data = await parseJson<{ tokens: AccessTokenInfo[] }>(res);
  return data.tokens ?? [];
}

/** Revoke every OAuth token for the current user — signs out all MCP clients. */
export async function revokeAllTokens(): Promise<{ revoked: number; tokens: AccessTokenInfo[] }> {
  const res = await fetch("/my/api/access/revoke-all", {
    ...FETCH_INIT,
    method: "POST",
    headers: { ...DASHBOARD_HEADERS, "Content-Type": "application/json" },
  });
  return parseJson(res);
}

// Back-compat aliases used by earlier stubs
export type Chat = DashboardChat;
export type Message = DashboardMessage;
