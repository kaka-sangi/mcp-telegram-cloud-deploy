/**
 * Offline Telethon StringSession → GramJS v1 StringSession conversion.
 *
 * Telethon v1 payload (after optional leading `1`, URL-safe base64):
 *   >B 4s H 256s   (263)  — IPv4
 *   >B 16s H 256s  (275)  — IPv6
 *
 * GramJS v1 session string = `1` + standard base64 of:
 *   [u8 dcId][i16BE addrLen][addr UTF-8][i16BE port][256 authKey]
 *
 * Pure re-serialization of the same MTProto auth key + DC metadata.
 * Never logs session material.
 */

import { Buffer } from "node:buffer";

export type ConvertOk = {
  ok: true;
  sessionString: string;
  dcId: number;
  serverAddress: string;
  port: number;
  keyLength: number;
};

export type ConvertErr = {
  ok: false;
  error: string;
};

export type ConvertResult = ConvertOk | ConvertErr;

const AUTH_KEY_LEN = 256;
const TELETHON_IPV4_LEN = 1 + 4 + 2 + AUTH_KEY_LEN; // 263
const TELETHON_IPV6_LEN = 1 + 16 + 2 + AUTH_KEY_LEN; // 275

/** DC → default Telegram production addresses (used when Telethon packed raw IP). */
const DC_DEFAULTS: Record<number, { ip: string; port: number }> = {
  1: { ip: "149.154.175.53", port: 443 },
  2: { ip: "149.154.167.51", port: 443 },
  3: { ip: "149.154.175.100", port: 443 },
  4: { ip: "149.154.167.91", port: 443 },
  5: { ip: "91.108.56.130", port: 443 },
};

function isZeroKey(key: Buffer): boolean {
  for (let i = 0; i < key.length; i++) {
    if (key[i] !== 0) return false;
  }
  return true;
}

function normalizeBase64(input: string): string {
  let s = input.trim().replace(/^session:/i, "");
  // Telethon often prefixes version byte as ASCII `1`
  if (s.startsWith("1") && s.length > 1 && !/^[A-Za-z0-9+/]/.test(s.slice(0, 1))) {
    // keep leading 1 for now; strip after detecting
  }
  // URL-safe → standard
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  // strip whitespace
  s = s.replace(/\s+/g, "");
  return s;
}

function decodeTelethonPayload(raw: string): Buffer | null {
  let s = raw.trim().replace(/\s+/g, "");
  // Strip Telethon version prefix `1` when the rest looks like base64
  if (s.startsWith("1") && s.length > 40) {
    const rest = s.slice(1);
    if (/^[A-Za-z0-9\-_+/=]+$/.test(rest)) {
      s = rest;
    }
  }
  s = s.replace(/-/g, "+").replace(/_/g, "/");
  // pad
  const pad = s.length % 4;
  if (pad) s += "=".repeat(4 - pad);
  try {
    return Buffer.from(s, "base64");
  } catch {
    return null;
  }
}

function ipv4ToString(buf: Buffer): string {
  return `${buf[0]}.${buf[1]}.${buf[2]}.${buf[3]}`;
}

function ipv6ToString(buf: Buffer): string {
  const parts: string[] = [];
  for (let i = 0; i < 16; i += 2) {
    parts.push(buf.readUInt16BE(i).toString(16));
  }
  // collapse simplest form
  return parts
    .join(":")
    .replace(/(^|:)0(:0)+(:|$)/, "$1::$3")
    .replace(/:{3,}/g, "::");
}

/**
 * Convert a Telethon session string to a GramJS-compatible StringSession.
 * Also accepts an already-GramJS session (leading `1` + standard base64 with
 * string address layout) and returns it unchanged after validation.
 */
export function telethonToGramjs(input: string): ConvertResult {
  if (typeof input !== "string" || !input.trim()) {
    return { ok: false, error: "empty session string" };
  }

  const trimmed = input.trim();

  // Fast path: already GramJS-shaped (`1` + standard base64 with string addr)
  const gramish = tryParseGramjs(trimmed);
  if (gramish.ok) return gramish;

  const payload = decodeTelethonPayload(trimmed);
  if (!payload) return { ok: false, error: "invalid base64" };

  if (payload.length !== TELETHON_IPV4_LEN && payload.length !== TELETHON_IPV6_LEN) {
    // Maybe already GramJS without our parser succeeding — try once more after pad fix
    return { ok: false, error: `unexpected Telethon payload length ${payload.length} (want 263 or 275)` };
  }

  let offset = 0;
  const dcId = payload.readUInt8(offset);
  offset += 1;
  if (dcId < 1 || dcId > 5) {
    return { ok: false, error: `invalid dcId ${dcId}` };
  }

  const isV6 = payload.length === TELETHON_IPV6_LEN;
  const ipBuf = payload.subarray(offset, offset + (isV6 ? 16 : 4));
  offset += isV6 ? 16 : 4;
  const port = payload.readUInt16BE(offset);
  offset += 2;
  const authKey = payload.subarray(offset, offset + AUTH_KEY_LEN);

  if (port === 0 || port > 32767) {
    return { ok: false, error: `invalid port ${port}` };
  }
  if (authKey.length !== AUTH_KEY_LEN || isZeroKey(authKey)) {
    return { ok: false, error: "invalid or zero auth key" };
  }

  let serverAddress = isV6 ? ipv6ToString(ipBuf) : ipv4ToString(ipBuf);
  // Prefer canonical DC host when IP is all-zero (some Telethon dumps)
  if (serverAddress === "0.0.0.0" || serverAddress === "::") {
    const def = DC_DEFAULTS[dcId];
    if (def) {
      serverAddress = def.ip;
    }
  }

  const sessionString = encodeGramjs(dcId, serverAddress, port, authKey);
  return {
    ok: true,
    sessionString,
    dcId,
    serverAddress,
    port,
    keyLength: AUTH_KEY_LEN,
  };
}

function tryParseGramjs(input: string): ConvertResult {
  let s = input.trim();
  if (!s.startsWith("1")) return { ok: false, error: "not gramjs" };
  s = s.slice(1).replace(/-/g, "+").replace(/_/g, "/");
  const pad = s.length % 4;
  if (pad) s += "=".repeat(4 - pad);
  let buf: Buffer;
  try {
    buf = Buffer.from(s, "base64");
  } catch {
    return { ok: false, error: "not gramjs" };
  }
  if (buf.length < 1 + 2 + 1 + 2 + AUTH_KEY_LEN) return { ok: false, error: "not gramjs" };
  let o = 0;
  const dcId = buf.readUInt8(o);
  o += 1;
  const addrLen = buf.readInt16BE(o);
  o += 2;
  if (addrLen <= 0 || addrLen > 256 || o + addrLen + 2 + AUTH_KEY_LEN > buf.length) {
    return { ok: false, error: "not gramjs" };
  }
  const serverAddress = buf.subarray(o, o + addrLen).toString("utf8");
  o += addrLen;
  const port = buf.readInt16BE(o);
  o += 2;
  const authKey = buf.subarray(o, o + AUTH_KEY_LEN);
  if (dcId < 1 || dcId > 5 || port <= 0 || isZeroKey(authKey)) {
    return { ok: false, error: "not gramjs" };
  }
  // Re-encode to canonical form
  const sessionString = encodeGramjs(dcId, serverAddress, port, authKey);
  return {
    ok: true,
    sessionString,
    dcId,
    serverAddress,
    port,
    keyLength: AUTH_KEY_LEN,
  };
}

function encodeGramjs(dcId: number, serverAddress: string, port: number, authKey: Buffer): string {
  const addr = Buffer.from(serverAddress, "utf8");
  const out = Buffer.alloc(1 + 2 + addr.length + 2 + AUTH_KEY_LEN);
  let o = 0;
  out.writeUInt8(dcId, o);
  o += 1;
  out.writeInt16BE(addr.length, o);
  o += 2;
  addr.copy(out, o);
  o += addr.length;
  out.writeInt16BE(port, o);
  o += 2;
  authKey.copy(out, o);
  return `1${out.toString("base64")}`;
}

/** List of destructive tool names exposed in the dashboard settings panel. */
export const DESTRUCTIVE_TOOL_NAMES = [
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
