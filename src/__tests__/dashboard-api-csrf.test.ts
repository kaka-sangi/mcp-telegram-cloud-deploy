// `src/config.ts` validates env at import time; dashboard-api.ts pulls it in transitively.
process.env.ISSUER ??= "https://dashboard-csrf-test.invalid";
process.env.TELEGRAM_API_ID ??= "1";
process.env.TELEGRAM_API_HASH ??= "stub";

import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { Hono } from "hono";

// Dynamic import: `config.ts` validates ISSUER at module-load time, so the env
// var above must land before dashboard-api.ts (which imports config.js) loads.
const { csrfOk } = await import("../routes/dashboard-api.js");

/** Wraps csrfOk in a route so we can drive it with realistic Hono Context headers. */
function makeProbe(): Hono {
  const app = new Hono();
  app.post("/probe", (c) => c.json({ ok: csrfOk(c) }));
  return app;
}

async function probe(headers: Record<string, string>): Promise<boolean> {
  const app = makeProbe();
  const res = await app.request("/probe", { method: "POST", headers });
  const body = (await res.json()) as { ok: boolean };
  return body.ok;
}

describe("csrfOk — exact-origin CSRF check", () => {
  it("allows a same-origin Origin header matching ISSUER exactly", async () => {
    assert.equal(await probe({ origin: "https://dashboard-csrf-test.invalid" }), true);
  });

  it("denies a cross-origin Origin header", async () => {
    assert.equal(await probe({ origin: "https://evil.example" }), false);
  });

  it("denies a scheme-mismatched Origin (http vs configured https ISSUER) — no scheme laxing", async () => {
    assert.equal(await probe({ origin: "http://dashboard-csrf-test.invalid" }), false);
  });

  it("denies a same-hostname different-port Origin", async () => {
    assert.equal(await probe({ origin: "https://dashboard-csrf-test.invalid:8443" }), false);
  });

  it("falls back to Referer when Origin is absent, matching ISSUER exactly", async () => {
    assert.equal(await probe({ referer: "https://dashboard-csrf-test.invalid/my/dashboard" }), true);
  });

  it("denies a cross-origin Referer when Origin is absent", async () => {
    assert.equal(await probe({ referer: "https://evil.example/phish" }), false);
  });

  it("Origin takes precedence over Referer — mismatched Origin denies even with a matching Referer", async () => {
    assert.equal(
      await probe({
        origin: "https://evil.example",
        referer: "https://dashboard-csrf-test.invalid/my/dashboard",
      }),
      false,
    );
  });

  it("falls back to Sec-Fetch-Site=same-origin when Origin and Referer are both absent", async () => {
    assert.equal(await probe({ "sec-fetch-site": "same-origin" }), true);
  });

  it("falls back to Sec-Fetch-Site=none (e.g. typed URL / bookmark) when Origin and Referer are absent", async () => {
    assert.equal(await probe({ "sec-fetch-site": "none" }), true);
  });

  it("denies Sec-Fetch-Site=cross-site when Origin and Referer are both absent", async () => {
    assert.equal(await probe({ "sec-fetch-site": "cross-site" }), false);
  });

  it("denies when no CSRF signal is present at all", async () => {
    assert.equal(await probe({}), false);
  });

  it("denies an unparseable Origin header", async () => {
    assert.equal(await probe({ origin: "not-a-url" }), false);
  });
});
