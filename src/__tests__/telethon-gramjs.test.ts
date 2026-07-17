import { describe, expect, test } from "bun:test";
import { Buffer } from "node:buffer";
import { DESTRUCTIVE_TOOL_NAMES, telethonToGramjs } from "../telethon-gramjs.js";

function buildTelethonIpv4(dcId: number, ip: [number, number, number, number], port: number, key: Buffer): string {
  const payload = Buffer.alloc(1 + 4 + 2 + 256);
  let o = 0;
  payload.writeUInt8(dcId, o);
  o += 1;
  Buffer.from(ip).copy(payload, o);
  o += 4;
  payload.writeUInt16BE(port, o);
  o += 2;
  key.copy(payload, o);
  return `1${payload.toString("base64").replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "")}`;
}

describe("telethonToGramjs", () => {
  test("rejects empty", () => {
    const r = telethonToGramjs("");
    expect(r.ok).toBe(false);
  });

  test("converts Telethon IPv4 payload and round-trips GramJS", () => {
    const key = Buffer.alloc(256, 7);
    key[0] = 1;
    const telethon = buildTelethonIpv4(2, [149, 154, 167, 51], 443, key);
    const converted = telethonToGramjs(telethon);
    expect(converted.ok).toBe(true);
    if (!converted.ok) return;
    expect(converted.dcId).toBe(2);
    expect(converted.port).toBe(443);
    expect(converted.keyLength).toBe(256);
    expect(converted.sessionString.startsWith("1")).toBe(true);

    const again = telethonToGramjs(converted.sessionString);
    expect(again.ok).toBe(true);
    if (!again.ok) return;
    expect(again.sessionString).toBe(converted.sessionString);
    expect(again.dcId).toBe(2);
  });

  test("rejects zero auth key", () => {
    const telethon = buildTelethonIpv4(1, [1, 2, 3, 4], 443, Buffer.alloc(256, 0));
    const r = telethonToGramjs(telethon);
    expect(r.ok).toBe(false);
  });

  test("destructive tool catalog has 11 entries", () => {
    expect(DESTRUCTIVE_TOOL_NAMES.length).toBe(11);
    expect(DESTRUCTIVE_TOOL_NAMES[0]).toContain("delete-message");
  });
});
