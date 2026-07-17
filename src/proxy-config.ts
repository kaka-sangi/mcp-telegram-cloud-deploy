export type SocksProxyOptions = {
  ip: string;
  port: number;
  socksType: 4 | 5;
  username?: string;
  password?: string;
};

export type MtProxyOptions = {
  ip: string;
  port: number;
  secret: string;
  MTProxy: true;
};

export type TelegramProxyOptions = SocksProxyOptions | MtProxyOptions;

/** Parse request proxy: MTProxy XOR SOCKS. Reject mixed/unknown fields. */
export function parseTelegramProxy(input: unknown): TelegramProxyOptions | { error: string } {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return { error: "invalid proxy" };
  }
  const raw = input as Record<string, unknown>;
  const allowed = new Set([
    "ip",
    "port",
    "socksType",
    "username",
    "password",
    "secret",
    "MTProxy",
  ]);
  for (const key of Object.keys(raw)) {
    if (!allowed.has(key)) return { error: "invalid proxy" };
  }

  if (typeof raw.ip !== "string" || raw.ip.length === 0) return { error: "invalid proxy" };
  if (typeof raw.port !== "number" || !Number.isInteger(raw.port) || raw.port < 1 || raw.port > 65535) {
    return { error: "invalid proxy" };
  }

  const isMt = raw.MTProxy === true || typeof raw.secret === "string";
  if (isMt) {
    if (raw.MTProxy !== true) return { error: "invalid proxy" };
    if (typeof raw.secret !== "string" || raw.secret.length === 0) return { error: "invalid proxy" };
    if (raw.socksType !== undefined || raw.username !== undefined || raw.password !== undefined) {
      return { error: "invalid proxy" };
    }
    return { ip: raw.ip, port: raw.port, secret: raw.secret, MTProxy: true };
  }

  if (raw.socksType !== 4 && raw.socksType !== 5) return { error: "invalid proxy" };
  if (raw.secret !== undefined || raw.MTProxy !== undefined) return { error: "invalid proxy" };
  if (raw.username !== undefined && typeof raw.username !== "string") return { error: "invalid proxy" };
  if (raw.password !== undefined && typeof raw.password !== "string") return { error: "invalid proxy" };

  const socks: SocksProxyOptions = {
    ip: raw.ip,
    port: raw.port,
    socksType: raw.socksType,
  };
  if (typeof raw.username === "string") socks.username = raw.username;
  if (typeof raw.password === "string") socks.password = raw.password;
  return socks;
}
