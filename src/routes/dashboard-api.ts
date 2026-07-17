import type { Context } from "hono";
import { Hono } from "hono";
import { config } from "../config.js";
import type { DestructiveGuard } from "../destructive-guard.js";
import { logger, logUser } from "../logger.js";
import type { OAuthProvider } from "../oauth.js";
import { parseTelegramProxy } from "../proxy-config.js";
import type { SessionManager } from "../session-manager.js";
import { DESTRUCTIVE_TOOL_NAMES, telethonToGramjs } from "../telethon-gramjs.js";

export interface DashboardApiDeps {
  destructive: DestructiveGuard;
  sessions: SessionManager;
  oauth: OAuthProvider;
}

const ADD_TOKEN_TTL_SECONDS = 600;

function getUsernameFromCookie(c: Context): string | undefined {
  const cookies = c.req.header("cookie") ?? "";
  const match = cookies.match(/(?:^|;\s*)tg_user=([^;]+)/);
  if (!match) return undefined;
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return undefined;
  }
}

function requireUser(c: Context, sessions: SessionManager): string | null {
  const username = getUsernameFromCookie(c);
  if (!username) return null;
  const saved = sessions.getSavedUserIds();
  if (!saved.includes(username)) return null;
  return username;
}

/** Exact-origin CSRF. Accepts Origin or Referer; also same-site when Origin
 * is omitted but Sec-Fetch-Site is same-origin (some browsers on form POST
 * behind reverse proxies). Compares exact origin (scheme + host + port) —
 * ISSUER must match the public URL byte-for-byte modulo a trailing slash.
 *
 * On denial, logs the received Origin/Referer alongside the configured issuer
 * origin (both are non-secret request metadata) so a misconfigured `ISSUER`
 * env var — the most common cause of a permanent "forbidden" on every
 * dashboard save — is diagnosable from server logs instead of a silent 403. */
export function csrfOk(c: Context): boolean {
  const issuer = config.issuer.replace(/\/+$/, "");
  let issuerOrigin: string;
  try {
    issuerOrigin = new URL(issuer).origin;
  } catch {
    logger.warn("CSRF denied: ISSUER is not a valid absolute URL", {
      component: "csrf",
      event: "csrf.denied",
      reason: "invalid_issuer",
      issuer,
    });
    return false;
  }

  const origin = c.req.header("origin");
  if (origin) {
    try {
      const ok = new URL(origin).origin === issuerOrigin;
      if (!ok) {
        logger.warn("CSRF denied: Origin does not match ISSUER", {
          component: "csrf",
          event: "csrf.denied",
          reason: "origin_mismatch",
          origin,
          issuerOrigin,
        });
      }
      return ok;
    } catch {
      return false;
    }
  }

  const referer = c.req.header("referer");
  if (referer) {
    try {
      const refererOrigin = new URL(referer).origin;
      const ok = refererOrigin === issuerOrigin;
      if (!ok) {
        logger.warn("CSRF denied: Referer does not match ISSUER", {
          component: "csrf",
          event: "csrf.denied",
          reason: "referer_mismatch",
          refererOrigin,
          issuerOrigin,
        });
      }
      return ok;
    } catch {
      return false;
    }
  }

  // Fallback: modern browsers send Sec-Fetch-Site on navigations/fetches.
  // Only accept when cookie auth is present (caller still checks requireUser).
  const site = (c.req.header("sec-fetch-site") ?? "").toLowerCase();
  if (site === "same-origin" || site === "same-site" || site === "none") {
    return true;
  }
  logger.warn("CSRF denied: no Origin/Referer and Sec-Fetch-Site is cross-site", {
    component: "csrf",
    event: "csrf.denied",
    reason: "no_signal",
    secFetchSite: site || undefined,
    issuerOrigin,
  });
  return false;
}

export function createDashboardApiRoutes({ destructive, sessions, oauth }: DashboardApiDeps): Hono {
  const app = new Hono({ strict: false });

  app.get("/session", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);

    let connected = false;
    try {
      const tg = await sessions.ensureActiveSession(userId);
      connected = tg.isConnected();
    } catch {
      connected = false;
    }

    // `issuerOrigin` (already public — it's literally the site's own URL) lets the
    // Access page render a live "expected vs actual origin" CSRF self-diagnostic
    // without needing server-log access when ISSUER is misconfigured.
    let issuerOrigin: string | null = null;
    try {
      issuerOrigin = new URL(config.issuer.replace(/\/+$/, "")).origin;
    } catch {
      issuerOrigin = null;
    }

    return c.json({
      username: userId,
      connected,
      enabled: destructive.isEnabled(userId),
      todayCount: destructive.todayOkCount(userId),
      dailyLimit: config.destructiveDailyLimit,
      brandName: config.brandName,
      destructiveTools: DESTRUCTIVE_TOOL_NAMES,
      issuerOrigin,
    });
  });

  app.patch("/settings", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    if (!csrfOk(c)) return c.json({ error: "forbidden" }, 403);

    let body: { enabled?: unknown };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "bad_request" }, 400);
    }
    if (typeof body.enabled !== "boolean") {
      return c.json({ error: "enabled must be boolean" }, 400);
    }

    destructive.setEnabled(userId, body.enabled);
    logger.info(`Destructive toggle (api): ${body.enabled ? "enabled" : "disabled"}`, {
      component: "destructive",
      userId: logUser(userId),
      event: "destructive.toggle",
      enabled: body.enabled ? 1 : 0,
    });

    return c.json({
      enabled: body.enabled,
      todayCount: destructive.todayOkCount(userId),
      dailyLimit: config.destructiveDailyLimit,
    });
  });

  app.get("/audit", (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    const limit = Math.min(Number(c.req.query("limit") ?? 100) || 100, 500);
    const rows = destructive.listForUser(userId, limit);
    return c.json({ rows });
  });

  app.get("/accounts", (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    const accounts = sessions.listAccounts(userId).map((a) => ({
      accountId: a.accountId,
      telegramUserId: a.telegramUserId,
      label: a.label,
      isPrimary: a.isPrimary,
      isActive: a.isActive,
      hasProxy: a.hasProxy,
      addedAt: a.addedAt,
      lastUsedAt: a.lastUsedAt,
    }));
    return c.json({ accounts });
  });

  app.post("/accounts/switch", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    if (!csrfOk(c)) return c.json({ error: "forbidden" }, 403);

    let body: { identifier?: unknown };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "bad_request" }, 400);
    }
    const identifier = typeof body.identifier === "string" ? body.identifier : "";
    if (!identifier) return c.json({ error: "identifier required" }, 400);

    const target = sessions.resolveAccount(userId, identifier);
    if (!target) return c.json({ error: "account not found" }, 404);

    try {
      sessions.setActiveAccount(userId, target.accountId);
    } catch (e) {
      return c.json({ error: (e as Error).message }, 400);
    }

    return c.json({
      ok: true,
      activeAccountId: target.accountId,
      accounts: sessions.listAccounts(userId),
    });
  });

  app.post("/accounts/add", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    if (!csrfOk(c)) return c.json({ error: "forbidden" }, 403);

    let body: { label?: unknown } = {};
    try {
      body = await c.req.json();
    } catch {
      // empty body ok
    }
    const label =
      typeof body.label === "string" && body.label.trim().length > 0 ? body.label.trim().slice(0, 64) : null;
    const token = sessions.createAddAccountToken(userId, label, ADD_TOKEN_TTL_SECONDS);
    const url = `${config.issuer}/accounts/add/${token}`;
    return c.json({
      ok: true,
      url,
      token,
      expiresInSeconds: ADD_TOKEN_TTL_SECONDS,
      label,
    });
  });

  app.delete("/accounts/:id", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    if (!csrfOk(c)) return c.json({ error: "forbidden" }, 403);

    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return c.json({ error: "cannot remove primary; use OAuth disconnect" }, 400);
    }
    const removed = sessions.removeAccount(userId, id);
    if (!removed) return c.json({ error: "account not found" }, 404);
    return c.json({ ok: true, accounts: sessions.listAccounts(userId) });
  });

  /** Update a secondary account's label and/or proxy config. Both fields optional
   *  — send only what changed. `proxy: null` clears the proxy (forces direct). */
  app.patch("/accounts/:id", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    if (!csrfOk(c)) return c.json({ error: "forbidden" }, 403);

    const id = Number(c.req.param("id"));
    if (!Number.isInteger(id) || id <= 0) {
      return c.json({ error: "cannot update primary account here" }, 400);
    }

    let body: { label?: unknown; proxy?: unknown };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "bad_request" }, 400);
    }

    if ("label" in body) {
      const label =
        typeof body.label === "string" && body.label.trim().length > 0 ? body.label.trim().slice(0, 64) : null;
      const ok = sessions.updateAccountLabel(userId, id, label);
      if (!ok) return c.json({ error: "account not found" }, 404);
    }

    if ("proxy" in body) {
      if (body.proxy === null) {
        sessions.updateAccountProxy(userId, id, null);
      } else {
        const parsed = parseTelegramProxy(body.proxy);
        if ("error" in parsed) return c.json({ error: parsed.error }, 400);
        const ok = sessions.updateAccountProxy(userId, id, parsed);
        if (!ok) return c.json({ error: "account not found" }, 404);
      }
    }

    logger.info("Account updated", {
      component: "dashboard",
      userId: logUser(userId),
      event: "account.update",
    });

    return c.json({ ok: true, accounts: sessions.listAccounts(userId) });
  });

  /** Offline Telethon → GramJS conversion (no network, no persist). */
  app.post("/session/convert", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    if (!csrfOk(c)) return c.json({ error: "forbidden" }, 403);

    let body: { sessionString?: unknown };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "bad_request" }, 400);
    }
    if (typeof body.sessionString !== "string") {
      return c.json({ error: "sessionString required" }, 400);
    }

    const result = telethonToGramjs(body.sessionString);
    if (!result.ok) return c.json({ error: result.error }, 400);

    // Never echo full session in logs — metadata only.
    logger.info("Telethon→GramJS convert ok", {
      component: "dashboard",
      userId: logUser(userId),
      event: "session.convert",
      dcId: result.dcId,
      keyLength: result.keyLength,
    });

    return c.json({
      ok: true,
      sessionString: result.sessionString,
      dcId: result.dcId,
      serverAddress: result.serverAddress,
      port: result.port,
      keyLength: result.keyLength,
    });
  });

  /** Import GramJS (or auto-converted Telethon) session as secondary account. */
  app.post("/session/import", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    if (!csrfOk(c)) return c.json({ error: "forbidden" }, 403);

    let body: { sessionString?: unknown; label?: unknown; asPrimary?: unknown };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "bad_request" }, 400);
    }
    if (typeof body.sessionString !== "string" || body.sessionString.length === 0) {
      return c.json({ error: "sessionString required" }, 400);
    }

    const converted = telethonToGramjs(body.sessionString);
    if (!converted.ok) return c.json({ error: converted.error }, 400);

    const label =
      typeof body.label === "string" && body.label.trim().length > 0 ? body.label.trim().slice(0, 64) : null;
    const asPrimary = body.asPrimary === true;

    const temp = sessions.createTempTelegram();
    try {
      temp.setSessionString(converted.sessionString);
      if (!(await temp.connect())) {
        return c.json({ error: "import failed — could not connect" }, 400);
      }
      const me = await temp.getMe();
      const telegramUserId = String(me.id);

      if (asPrimary) {
        sessions.saveSessionString(userId, converted.sessionString);
        sessions.setPrimaryTelegramUserId(userId, telegramUserId);
        await sessions.adoptSession(userId, temp);
        return c.json({
          ok: true,
          mode: "primary",
          telegramUserId,
          username: me.username ?? null,
        });
      }

      // Secondary attach
      const primarySession = sessions.getPrimarySessionString(userId);
      if (!primarySession) {
        return c.json({ error: "no primary session — import as primary first or complete QR login" }, 404);
      }
      const primaryId = sessions.getPrimaryTelegramUserId(userId);
      if (primaryId && primaryId === telegramUserId) {
        return c.json({ error: "duplicate primary account" }, 409);
      }

      const accountId = sessions.addAccount(userId, telegramUserId, converted.sessionString, label);
      await temp.disconnect().catch(() => {});
      return c.json({
        ok: true,
        mode: "secondary",
        accountId,
        telegramUserId,
        username: me.username ?? null,
        label,
      });
    } catch (e) {
      await temp.disconnect().catch(() => {});
      return c.json({ error: `import failed: ${(e as Error).message}` }, 400);
    }
  });

  app.get("/chats", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);

    const limit = Math.min(Number(c.req.query("limit") ?? 30) || 30, 100);
    try {
      const tg = await sessions.ensureActiveSession(userId);
      if (!tg.isConnected()) return c.json({ chats: [], connected: false });
      const dialogs = await tg.getDialogs(limit);
      const chats = dialogs.map((d) => ({
        id: String(d.id),
        title: d.name || String(d.id),
        type: d.type ?? "private",
        unread: d.unreadCount ?? 0,
      }));
      return c.json({ chats, connected: true });
    } catch (e) {
      return c.json({ chats: [], connected: false, error: (e as Error).message });
    }
  });

  app.get("/messages", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);

    const chatId = c.req.query("chatId");
    if (!chatId) return c.json({ error: "chatId required" }, 400);
    const limit = Math.min(Number(c.req.query("limit") ?? 40) || 40, 100);

    try {
      const tg = await sessions.ensureActiveSession(userId);
      if (!tg.isConnected()) return c.json({ messages: [], connected: false });
      const msgs = await tg.getMessages(chatId, limit);
      const messages = msgs.map((m) => ({
        id: String(m.id),
        text: m.text || "",
        from: m.sender || "unknown",
        date: m.date ?? null,
        out: false,
      }));
      return c.json({ messages, connected: true });
    } catch (e) {
      return c.json({ messages: [], connected: false, error: (e as Error).message });
    }
  });

  /** Access-management page data: cookie session identity + live OAuth token list.
   *  Never exposes token values — only opaque per-token ids from listTokensForUser. */
  app.get("/access", (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    return c.json({
      username: userId,
      tokens: oauth.listTokensForUser(userId),
    });
  });

  /** Revoke a single OAuth token by its opaque id (from GET /access). */
  app.post("/access/revoke", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    if (!csrfOk(c)) return c.json({ error: "forbidden" }, 403);

    let body: { id?: unknown };
    try {
      body = await c.req.json();
    } catch {
      return c.json({ error: "bad_request" }, 400);
    }
    if (typeof body.id !== "string" || body.id.length === 0) {
      return c.json({ error: "id required" }, 400);
    }
    const ok = oauth.revokeTokenById(userId, body.id);
    if (!ok) return c.json({ error: "token not found" }, 404);
    return c.json({ ok: true, tokens: oauth.listTokensForUser(userId) });
  });

  /** Revoke every OAuth token for the current user — signs out all MCP clients. */
  app.post("/access/revoke-all", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);
    if (!csrfOk(c)) return c.json({ error: "forbidden" }, 403);

    const revoked = oauth.revokeAllUserTokens(userId);
    return c.json({ ok: true, revoked, tokens: oauth.listTokensForUser(userId) });
  });

  /** SSE heartbeat with connection + quota snapshot. */
  app.get("/stream", async (c) => {
    const userId = requireUser(c, sessions);
    if (!userId) return c.json({ error: "unauthorized" }, 401);

    const encoder = new TextEncoder();
    let closed = false;
    const stream = new ReadableStream({
      start(controller) {
        const send = (event: string, data: unknown) => {
          if (closed) return;
          controller.enqueue(encoder.encode(`event: ${event}\ndata: ${JSON.stringify(data)}\n\n`));
        };

        const tick = async () => {
          if (closed) return;
          let connected = false;
          try {
            const tg = await sessions.ensureActiveSession(userId);
            connected = tg.isConnected();
          } catch {
            connected = false;
          }
          send("status", {
            connected,
            username: userId,
            enabled: destructive.isEnabled(userId),
            todayCount: destructive.todayOkCount(userId),
            dailyLimit: config.destructiveDailyLimit,
            activeAccountId: sessions.getActiveAccountId(userId),
            accountCount: sessions.listAccounts(userId).length,
            ts: Date.now(),
          });
        };

        void tick();
        const iv = setInterval(() => void tick(), 30_000);

        c.req.raw.signal.addEventListener("abort", () => {
          closed = true;
          clearInterval(iv);
          try {
            controller.close();
          } catch {
            /* already closed */
          }
        });
      },
      cancel() {
        closed = true;
      },
    });

    return new Response(stream, {
      headers: {
        "Content-Type": "text/event-stream",
        "Cache-Control": "no-cache",
        Connection: "keep-alive",
      },
    });
  });

  return app;
}
