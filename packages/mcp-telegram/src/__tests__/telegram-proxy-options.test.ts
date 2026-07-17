import assert from "node:assert";
import { afterEach, describe, it } from "node:test";
import {
  resolveProxyForOptions,
  TelegramService,
  type TelegramProxyOptions,
} from "../telegram-client.js";

const PROXY_ENV_NAMES = [
  "TELEGRAM_PROXY_IP",
  "TELEGRAM_PROXY_PORT",
  "TELEGRAM_PROXY_SOCKS_TYPE",
  "TELEGRAM_PROXY_USERNAME",
  "TELEGRAM_PROXY_PASSWORD",
  "TELEGRAM_PROXY_SECRET",
] as const;

const originalProxyEnv = Object.fromEntries(PROXY_ENV_NAMES.map((name) => [name, process.env[name]]));

function clearProxyEnv(): void {
  for (const name of PROXY_ENV_NAMES) delete process.env[name];
}

afterEach(() => {
  clearProxyEnv();
  for (const name of PROXY_ENV_NAMES) {
    const value = originalProxyEnv[name];
    if (value !== undefined) process.env[name] = value;
  }
});

describe("resolveProxyForOptions", () => {
  it("uses explicit object over env", () => {
    const option: TelegramProxyOptions = { ip: "10.0.0.1", port: 1080, socksType: 5 };
    const env: TelegramProxyOptions = { ip: "10.0.0.2", port: 1081, socksType: 4 };
    assert.deepStrictEqual(resolveProxyForOptions(option, env), option);
  });

  it("null forces direct even when env present", () => {
    const env: TelegramProxyOptions = { ip: "10.0.0.2", port: 1081, socksType: 4 };
    assert.strictEqual(resolveProxyForOptions(null, env), undefined);
  });

  it("undefined falls back to env", () => {
    const env: TelegramProxyOptions = { ip: "10.0.0.2", port: 1081, socksType: 4 };
    assert.deepStrictEqual(resolveProxyForOptions(undefined, env), env);
    assert.strictEqual(resolveProxyForOptions(undefined, undefined), undefined);
  });
});

describe("TelegramService proxy options", () => {
  it("preserves tri-state constructor choice; effective selection matches both call sites", () => {
    clearProxyEnv();
    const proxyA: TelegramProxyOptions = { ip: "127.0.0.1", port: 1080, socksType: 5 };
    const proxyB: TelegramProxyOptions = { ip: "127.0.0.2", port: 1081, socksType: 4 };
    const serviceA = new TelegramService(1, "test", { proxy: proxyA });
    const envOnlyService = new TelegramService(1, "test");
    const forceDirect = new TelegramService(1, "test", { proxy: null });
    const serviceB = new TelegramService(1, "test", { proxy: proxyB });

    process.env.TELEGRAM_PROXY_IP = "127.0.0.3";
    process.env.TELEGRAM_PROXY_PORT = "1082";

    assert.strictEqual(envOnlyService.getProxyOptions(), undefined);
    assert.strictEqual(forceDirect.getProxyOptions(), null);
    assert.strictEqual(serviceA.getProxyOptions(), proxyA);
    assert.strictEqual(serviceB.getProxyOptions(), proxyB);
    assert.notStrictEqual(serviceA.getProxyOptions(), serviceB.getProxyOptions());

    // Same pure helper used by connect() and startQrLogin():
    assert.deepStrictEqual(resolveProxyForOptions(serviceA.getProxyOptions()), proxyA);
    assert.strictEqual(resolveProxyForOptions(forceDirect.getProxyOptions()), undefined);
    assert.deepStrictEqual(resolveProxyForOptions(envOnlyService.getProxyOptions()), {
      ip: "127.0.0.3",
      port: 1082,
      socksType: 5,
    });
  });
});

describe("TelegramService proxy call-site wiring", () => {
  it("connect and startQrLogin both call resolveProxyForOptions", async () => {
    // Source-level contract: both GramJS construction sites must use the pure helper.
    // Network-free; catches regressions that bypass options.proxy / null force-direct.
    const { readFileSync } = await import("node:fs");
    const { fileURLToPath } = await import("node:url");
    const { dirname, join } = await import("node:path");
    const here = dirname(fileURLToPath(import.meta.url));
    const src = readFileSync(join(here, "../telegram-client.ts"), "utf8");
    const matches = src.match(/const proxy = resolveProxyForOptions\(this\.instanceProxy\);/g) ?? [];
    assert.equal(matches.length, 2, "expected resolveProxyForOptions in connect() and startQrLogin()");
    assert.equal(src.includes("this.instanceProxy ?? resolveProxy()"), false);
  });
});
