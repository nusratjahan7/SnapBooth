import { io, type Socket } from "socket.io-client";
import type {
  ClientToServerEvents,
  ServerToClientEvents,
} from "./protocol.ts";

export type SignalSocket = Socket<ServerToClientEvents, ClientToServerEvents>;

/** Socket.IO signaling endpoint. Set this to the public service in production. */
export const SIGNAL_URL =
  process.env.NEXT_PUBLIC_SIGNAL_URL?.trim() || "http://localhost:4001";

/**
 * A fresh socket per room screen.
 *
 * Reconnection is automatic: the server replaces the guest's seat using the
 * stable client id, and the hook rebuilds peer connections on `connect`.
 */
export function createSignalSocket(): SignalSocket {
  return io(SIGNAL_URL, {
    autoConnect: false,
    transports: ["websocket", "polling"],
    reconnection: true,
    reconnectionAttempts: Infinity,
    reconnectionDelay: 500,
    reconnectionDelayMax: 5_000,
    timeout: 12_000,
  });
}
