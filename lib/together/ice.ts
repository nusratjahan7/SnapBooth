import type { IceResponse, IceServerConfig } from "./protocol.ts";
import { SIGNAL_URL } from "./socket.ts";

/** Enough to connect on friendly networks; TURN is required behind strict NATs. */
export const FALLBACK_ICE_SERVERS: IceServerConfig[] = [
  { urls: "stun:stun.l.google.com:19302" },
];

function isIceServer(value: unknown): value is IceServerConfig {
  if (!value || typeof value !== "object") return false;
  const urls = (value as { urls?: unknown }).urls;
  if (typeof urls === "string") return urls.length > 0;
  return (
    Array.isArray(urls) &&
    urls.length > 0 &&
    urls.every((url) => typeof url === "string")
  );
}

/** Validate the `/ice` response, falling back to public STUN. */
export function iceServersFromResponse(body: unknown): IceServerConfig[] {
  if (!body || typeof body !== "object") return FALLBACK_ICE_SERVERS;
  const servers = (body as IceResponse).iceServers;
  if (!Array.isArray(servers)) return FALLBACK_ICE_SERVERS;
  const valid = servers.filter(isIceServer);
  return valid.length > 0 ? valid : FALLBACK_ICE_SERVERS;
}

/** STUN/TURN come from the signaling service so TURN credentials stay server-side. */
export async function fetchIceServers(): Promise<IceServerConfig[]> {
  try {
    const response = await fetch(`${SIGNAL_URL}/ice`);
    if (!response.ok) return FALLBACK_ICE_SERVERS;
    return iceServersFromResponse(await response.json());
  } catch {
    return FALLBACK_ICE_SERVERS;
  }
}
