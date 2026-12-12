import type { IceServerConfig } from "../../lib/together/protocol.ts";

/**
 * STUN/TURN are configured on the server, so TURN credentials never end up in
 * the client bundle. The browser fetches `/ice` before opening peer
 * connections.
 */
export const DEFAULT_STUN_URLS = ["stun:stun.l.google.com:19302"];

type Env = Record<string, string | undefined>;

export function parseUrlList(value: string | undefined): string[] {
  if (typeof value !== "string") return [];
  return value
    .split(",")
    .map((url) => url.trim())
    .filter(Boolean);
}

export function buildIceServers(env: Env): IceServerConfig[] {
  const stun = parseUrlList(env.STUN_URLS);
  const servers: IceServerConfig[] = [
    { urls: stun.length > 0 ? stun : DEFAULT_STUN_URLS },
  ];

  const turn = parseUrlList(env.TURN_URLS ?? env.TURN_URL);
  if (turn.length > 0) {
    const server: IceServerConfig = { urls: turn };
    if (env.TURN_USERNAME) server.username = env.TURN_USERNAME;
    if (env.TURN_CREDENTIAL) server.credential = env.TURN_CREDENTIAL;
    servers.push(server);
  }

  return servers;
}
