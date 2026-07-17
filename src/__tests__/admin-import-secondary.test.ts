/**
 * Admin POST /import-secondary-account.
 * Env-before-import pattern (config/crypto resolve at module load).
 */
process.env.ISSUER = "https://test.example.com";
process.env.TELEGRAM_API_ID = "12345";
process.env.TELEGRAM_API_HASH = "test-hash";
process.env.ADMIN_TOKEN = "admin-import-secondary-test-token";
process.env.SESSION_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { TelegramService } from "@overpod/mcp-telegram/service";
import type { SessionManager as SessionManagerType } from "../session-manager.js";
import type { TelegramProxyOptions } from "../proxy-config.js";

const { SessionManager } = (await import("../session-manager.js")) as {
  SessionManager: typeof SessionManagerType;
};
const { OAuthProvider } = await import("../oauth.js");
const { UsageTracker } = await import("../usage.js");
const { createAdminRoutes } = await import("../routes/admin.js");
const { parseTelegramProxy } = await import("../proxy-config.js");
const { decryptSecret, isEncrypted } = await import("../crypto.js");

class StubTelegramService {
  connected = false;
  sessionString: string | undefined;
  disconnected = false;
  options: { proxy?: TelegramProxyOptions | null } | undefined;
  me: { id: string; username?: string; firstName?: string };
  connectOk: boolean;

  constructor(
    options: { proxy?: TelegramProxyOptions | null } | undefined,
    me: { id: string; username?: string; firstName?: string },
    connectOk = true,
  ) {
    this.options = options;
    this.me = me;
    this.connectOk = connectOk;
  }

  setSessionString(session: string): void {
    this.sessionString = session;
  }
  getSessionString(): string {
    return this.sessionString ?? "";
  }
  async connect(): Promise<boolean> {
    this.connected = this.connectOk;
    return this.connectOk;
  }
  async ensureConnected(): Promise<boolean> {
    return this.connect();
  }
  async disconnect(): Promise<void> {
    this.disconnected = true;
    this.connected = false;
  }
  async logOut(): Promise<boolean> {
    this.connected = false;
    return true;
  }
  isConnected(): boolean {
    return this.connected;
  }
  async getMe(): Promise<{ id: string; username?: string; firstName?: string }> {
    return this.me;
  }
}

type Stub = StubTelegramService;

function makeFixture(opts?: {
  importConnectOk?: boolean;
  primaryConnectOk?: boolean;
  importId?: string;
  primaryId?: string;
}) {
  const created: Stub[] = [];
  const importId = opts?.importId ?? "9001";
  const primaryId = opts?.primaryId ?? "1001";
  const importConnectOk = opts?.importConnectOk ?? true;
  const primaryConnectOk = opts?.primaryConnectOk ?? true;

  const sessions = new SessionManager(":memory:", (_apiId, _apiHash, options) => {
    // First temp client in the route is the import; second is primary verify.
    const isPrimaryClient = created.length >= 1;
    const me = isPrimaryClient
      ? { id: primaryId, username: "owner_user" }
      : { id: importId, username: "secondary_user" };
    const connectOk = isPrimaryClient ? primaryConnectOk : importConnectOk;
    const stub = new StubTelegramService(options, me, connectOk);
    created.push(stub);
    return stub as unknown as TelegramService;
  });

  const db = sessions.getDb();
  const oauth = new OAuthProvider({ issuer: "https://test.example.com", db });
  const usage = new UsageTracker(db);
  const app = createAdminRoutes({ oauth, sessions, usage });
  return { sessions, db, app, created };
}

const AUTH = { Authorization: "Bearer admin-import-secondary-test-token" };

function accountCount(db: ReturnType<SessionManagerType["getDb"]>): number {
  const row = db.prepare("SELECT count(*) AS c FROM telegram_accounts").get();
  if (row && typeof row === "object" && "c" in row) {
    return Number(row.c);
  }
  return -1;
}

describe("parseTelegramProxy", () => {
  it("accepts SOCKS5 and MTProxy, rejects mixed", () => {
    assert.deepEqual(parseTelegramProxy({ ip: "1.1.1.1", port: 1080, socksType: 5 }), {
      ip: "1.1.1.1",
      port: 1080,
      socksType: 5,
    });
    assert.deepEqual(parseTelegramProxy({ ip: "1.1.1.1", port: 443, secret: "ab", MTProxy: true }), {
      ip: "1.1.1.1",
      port: 443,
      secret: "ab",
      MTProxy: true,
    });
    assert.equal("error" in parseTelegramProxy({ ip: "1.1.1.1", port: 1080, socksType: 5, secret: "x" }), true);
    assert.equal("error" in parseTelegramProxy({ ip: "1.1.1.1", port: 443, MTProxy: true }), true);
    assert.equal("error" in parseTelegramProxy({ ip: "1.1.1.1", port: 1080 }), true);
  });
});

describe("POST /import-secondary-account", () => {
  it("returns 401 without admin token", async () => {
    const { app } = makeFixture();
    const res = await app.request("/import-secondary-account", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ ownerUserId: "o", sessionString: "s" }),
    });
    assert.equal(res.status, 401);
  });

  it("returns 404 when owner has no primary session", async () => {
    const { app, db } = makeFixture();
    const before = accountCount(db);
    const res = await app.request("/import-secondary-account", {
      method: "POST",
      headers: { ...AUTH, "content-type": "application/json" },
      body: JSON.stringify({ ownerUserId: "missing", sessionString: "sess-import" }),
    });
    assert.equal(res.status, 404);
    assert.equal(accountCount(db), before);
  });

  it("persists secondary with encrypted proxy, caches primary id, disconnects temps", async () => {
    const { app, sessions, db, created } = makeFixture();
    sessions.saveSessionString("owner-1", "primary-session");
    const proxy = { ip: "10.0.0.9", port: 1080, socksType: 5 as const, username: "u", password: "p" };
    const res = await app.request("/import-secondary-account", {
      method: "POST",
      headers: { ...AUTH, "content-type": "application/json" },
      body: JSON.stringify({
        ownerUserId: "owner-1",
        sessionString: "secondary-session",
        label: "BD01",
        proxy,
      }),
    });
    assert.equal(res.status, 200);
    const body = await res.json();
    assert.equal(typeof body === "object" && body !== null && "ok" in body && body.ok, true);
    assert.equal(
      typeof body === "object" && body !== null && "telegramUserId" in body && body.telegramUserId,
      "9001",
    );
    assert.equal(typeof body === "object" && body !== null && "sessionString" in body, false);
    assert.equal(typeof body === "object" && body !== null && "proxy" in body, false);

    const accountId =
      typeof body === "object" && body !== null && "accountId" in body ? Number(body.accountId) : -1;
    const row = db
      .prepare("SELECT session_string, proxy_config, label FROM telegram_accounts WHERE account_id = ?")
      .get(accountId);
    assert.ok(row && typeof row === "object");
    const sessionString =
      row && typeof row === "object" && "session_string" in row ? String(row.session_string) : "";
    const proxyConfig =
      row && typeof row === "object" && "proxy_config" in row ? String(row.proxy_config) : "";
    const label = row && typeof row === "object" && "label" in row ? String(row.label) : "";
    assert.equal(isEncrypted(sessionString), true);
    assert.equal(isEncrypted(proxyConfig), true);
    assert.equal(decryptSecret(sessionString), "secondary-session");
    assert.deepEqual(JSON.parse(decryptSecret(proxyConfig)), proxy);
    assert.equal(label, "BD01");
    assert.equal(sessions.getPrimaryTelegramUserId("owner-1"), "1001");
    assert.equal(created.length >= 2, true);
    assert.equal(created.every((s) => s.disconnected), true);
  });

  it("no DB row when import connect fails; still disconnects", async () => {
    const { app, sessions, db, created } = makeFixture({ importConnectOk: false });
    sessions.saveSessionString("owner-1", "primary-session");
    const res = await app.request("/import-secondary-account", {
      method: "POST",
      headers: { ...AUTH, "content-type": "application/json" },
      body: JSON.stringify({ ownerUserId: "owner-1", sessionString: "bad-session" }),
    });
    assert.equal(res.status, 400);
    assert.equal(accountCount(db), 0);
    assert.equal(created[0]?.disconnected, true);
  });

  it("409 when imported identity matches primary", async () => {
    const { app, sessions, db } = makeFixture({ importId: "1001", primaryId: "1001" });
    sessions.saveSessionString("owner-1", "primary-session");
    const res = await app.request("/import-secondary-account", {
      method: "POST",
      headers: { ...AUTH, "content-type": "application/json" },
      body: JSON.stringify({ ownerUserId: "owner-1", sessionString: "same-as-primary" }),
    });
    assert.equal(res.status, 409);
    assert.equal(accountCount(db), 0);
  });

  it("503 when primary cannot be verified and no cached id", async () => {
    const { app, sessions, db } = makeFixture({ primaryConnectOk: false });
    sessions.saveSessionString("owner-1", "primary-session");
    const res = await app.request("/import-secondary-account", {
      method: "POST",
      headers: { ...AUTH, "content-type": "application/json" },
      body: JSON.stringify({ ownerUserId: "owner-1", sessionString: "secondary-session" }),
    });
    assert.equal(res.status, 503);
    assert.equal(accountCount(db), 0);
  });

  it("uses cached primary telegram id when live primary connect fails", async () => {
    const { app, sessions, db } = makeFixture({ primaryConnectOk: false, importId: "9001", primaryId: "1001" });
    sessions.saveSessionString("owner-1", "primary-session");
    sessions.setPrimaryTelegramUserId("owner-1", "1001");
    const res = await app.request("/import-secondary-account", {
      method: "POST",
      headers: { ...AUTH, "content-type": "application/json" },
      body: JSON.stringify({ ownerUserId: "owner-1", sessionString: "secondary-session", proxy: null }),
    });
    assert.equal(res.status, 200);
    assert.equal(accountCount(db), 1);
    const row = db.prepare("SELECT proxy_config FROM telegram_accounts LIMIT 1").get();
    const proxyConfig =
      row && typeof row === "object" && "proxy_config" in row ? String(row.proxy_config) : "";
    assert.equal(isEncrypted(proxyConfig), true);
    assert.equal(JSON.parse(decryptSecret(proxyConfig)), null);
  });

  it("409 via cached primary id when import matches primary", async () => {
    const { app, sessions, db } = makeFixture({ primaryConnectOk: false, importId: "1001", primaryId: "1001" });
    sessions.saveSessionString("owner-1", "primary-session");
    sessions.setPrimaryTelegramUserId("owner-1", "1001");
    const res = await app.request("/import-secondary-account", {
      method: "POST",
      headers: { ...AUTH, "content-type": "application/json" },
      body: JSON.stringify({ ownerUserId: "owner-1", sessionString: "same-as-primary" }),
    });
    assert.equal(res.status, 409);
    assert.equal(accountCount(db), 0);
  });

  it("rejects mixed MTProxy+SOCKS proxy", async () => {
    const { app, sessions } = makeFixture();
    sessions.saveSessionString("owner-1", "primary-session");
    const res = await app.request("/import-secondary-account", {
      method: "POST",
      headers: { ...AUTH, "content-type": "application/json" },
      body: JSON.stringify({
        ownerUserId: "owner-1",
        sessionString: "secondary-session",
        proxy: { ip: "1.1.1.1", port: 1080, socksType: 5, secret: "x", MTProxy: true },
      }),
    });
    assert.equal(res.status, 400);
  });
});
