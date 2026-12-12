import type { SoloLayoutId } from "../strip/types.ts";

/**
 * Shared Socket.IO contract for Duo/Squad rooms.
 *
 * The signaling service is deliberately dumb: it relays SDP offers/answers and
 * ICE candidates, and never receives media. Video travels browser-to-browser
 * over WebRTC. Keep this module free of browser-only runtime APIs so the Node
 * service can import it too.
 */

export const ROOM_CODE_LENGTH = 8;
/** Unambiguous characters, so a code read aloud still works. */
export const ROOM_CODE_ALPHABET = "23456789abcdefghjkmnpqrstuvwxyz";
export const MIN_ROOM_CAPACITY = 2;
export const MAX_ROOM_CAPACITY = 4;
/** An empty room is removed after this much inactivity. */
export const ROOM_TTL_MS = 60 * 60 * 1000;

const ROOM_CODE_PATTERN = new RegExp(
  `^[${ROOM_CODE_ALPHABET}]{${ROOM_CODE_LENGTH}}$`,
);

export function isValidRoomCode(code: unknown): code is string {
  return typeof code === "string" && ROOM_CODE_PATTERN.test(code);
}

export function normalizeRoomCode(code: string): string {
  return code.trim().toLowerCase();
}

export type RoomParticipant = {
  id: string;
  name: string;
  ready: boolean;
};

export type TogetherComposition = "split" | "rotate";

/**
 * The only room state the server stores. No photos, no filters: filters are
 * applied by each sender before its frames are shared.
 */
export type RoomSettings = {
  layoutId: SoloLayoutId;
  frameId: string;
  shotsCount: number;
  countdownSec: number;
  composition: TogetherComposition;
};

export const DEFAULT_ROOM_SETTINGS: RoomSettings = {
  layoutId: "classic",
  frameId: "classic-frame1",
  shotsCount: 4,
  countdownSec: 3,
  composition: "split",
};

export type FrameSuggestion = {
  participantId: string;
  frameId: string;
};

export type RoomSnapshot = {
  code: string;
  capacity: number;
  hostId: string | null;
  participants: RoomParticipant[];
  settings: RoomSettings;
  /** Server wall-clock time when this snapshot was produced. */
  serverTime: number;
};

export type SignalData = {
  description?: RTCSessionDescriptionInit;
  candidate?: RTCIceCandidateInit;
};

export type IceServerConfig = {
  urls: string | string[];
  username?: string;
  credential?: string;
};

export type IceResponse = { iceServers: IceServerConfig[] };

export type JoinFailureReason = "not-found" | "full" | "invalid";

export type JoinAck =
  | {
      ok: true;
      selfId: string;
      participant: RoomParticipant;
      room: RoomSnapshot;
      /** Present when a capture was already running as this socket joined. */
      capture?: CaptureStartedEvent;
    }
  | { ok: false; reason: JoinFailureReason; capacity?: number };

export type CreateAck =
  | { ok: true; code: string; capacity: number }
  | { ok: false; reason: string };

export type TimeSyncAck = { t0: number; t1: number; serverTime: number };

export type CaptureStartPayload = {
  shots: number;
  leadMs: number;
  intervalMs: number;
};

export type CaptureStartAck =
  | { ok: true; startAt: number }
  | { ok: false; reason: string };

/**
 * The only multi-camera capture data that crosses the signaling service: a
 * server-synced start time and the roster snapshot. Frames stay peer-to-peer.
 */
export type CaptureStartedEvent = {
  startAt: number;
  shots: number;
  intervalMs: number;
  participants: RoomParticipant[];
  settings: RoomSettings;
};

export type SettingsUpdateAck =
  | { ok: true; settings: RoomSettings }
  | { ok: false; reason: string };

export type RoomCreatePayload = { capacity?: number; name?: string };
export type RoomJoinPayload = { code: string; clientId: string; name?: string };
export type ReadyPayload = { ready: boolean };
export type SignalPayload = { to: string; data: SignalData };
export type SignalEvent = { from: string; data: SignalData };
export type PeerJoinedEvent = { participant: RoomParticipant };
export type PeerLeftEvent = { id: string };
export type PeerReadyEvent = { id: string; ready: boolean };

export interface ClientToServerEvents {
  "room:create": (
    payload: RoomCreatePayload,
    ack: (result: CreateAck) => void,
  ) => void;
  "room:join": (
    payload: RoomJoinPayload,
    ack: (result: JoinAck) => void,
  ) => void;
  "room:leave": (ack?: (result: { ok: true }) => void) => void;
  "peer:ready": (payload: ReadyPayload) => void;
  "signal": (payload: SignalPayload) => void;
  "capture:start": (
    payload: CaptureStartPayload,
    ack: (result: CaptureStartAck) => void,
  ) => void;
  "settings:update": (
    payload: Partial<RoomSettings>,
    ack: (result: SettingsUpdateAck) => void,
  ) => void;
  "settings:suggest": (payload: { frameId: string }) => void;
  "time:sync": (
    payload: { t0: number },
    ack: (result: TimeSyncAck) => void,
  ) => void;
}

export interface ServerToClientEvents {
  "peer:joined": (payload: PeerJoinedEvent) => void;
  "peer:left": (payload: PeerLeftEvent) => void;
  "peer:ready": (payload: PeerReadyEvent) => void;
  "room:state": (room: RoomSnapshot) => void;
  "signal": (payload: SignalEvent) => void;
  "capture:started": (event: CaptureStartedEvent) => void;
  "settings:suggestion": (suggestion: FrameSuggestion) => void;
  /** Another socket took this client id; stop reconnecting. */
  "session:replaced": () => void;
}
