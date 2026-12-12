import { createServer, type ServerResponse } from "node:http";
import { Server, type Socket } from "socket.io";
import {
  MAX_ROOM_CAPACITY,
  MIN_ROOM_CAPACITY,
  isValidRoomCode,
  normalizeRoomCode,
  type CaptureStartAck,
  type CaptureStartedEvent,
  type CreateAck,
  type FrameSuggestion,
  type JoinAck,
  type RoomSettings,
  type SettingsUpdateAck,
  type TimeSyncAck,
} from "../../lib/together/protocol.ts";
import { newRoomCode } from "./codes.ts";
import { buildIceServers } from "./ice.ts";
import { RoomRegistry } from "./rooms.ts";
import { sanitizeSignal } from "./signal.ts";

export type SignalingOptions = {
  /** Browser origins allowed to reach the service. Use ["*"] for local dev. */
  clientOrigins?: string[];
  ttlMs?: number;
  now?: () => number;
};

export type SignalingServer = {
  httpServer: ReturnType<typeof createServer>;
  io: Server;
  rooms: RoomRegistry;
  close: () => Promise<void>;
};

type SocketData = { roomCode?: string; clientId?: string };

const HEALTH_PATH = "/health";
const ICE_PATH = "/ice";
const SWEEP_INTERVAL_MS = 60 * 1000;
/** How long a capture stays locked/active after its planned end. */
const CAPTURE_ACTIVE_GRACE_MS = 5 * 1000;

const SETTINGS_KEYS = new Set([
  "layoutId",
  "frameId",
  "shotsCount",
  "countdownSec",
  "composition",
]);

const SOLO_LAYOUTS = new Set(["classic", "grid", "big-grid"]);

function sendJson(
  response: ServerResponse,
  status: number,
  body: unknown,
): void {
  const payload = JSON.stringify(body);
  response.statusCode = status;
  response.setHeader("Content-Type", "application/json; charset=utf-8");
  response.setHeader("Content-Length", Buffer.byteLength(payload));
  response.end(payload);
}

function allowedOrigin(
  requestOrigin: string | undefined,
  origins: string[],
): string | null {
  if (origins.includes("*")) return "*";
  if (requestOrigin && origins.includes(requestOrigin)) return requestOrigin;
  return null;
}

function readCapacity(payload: unknown): number {
  if (payload && typeof payload === "object" && "capacity" in payload) {
    const value = (payload as { capacity?: unknown }).capacity;
    if (typeof value === "number" && Number.isFinite(value)) {
      return Math.min(
        MAX_ROOM_CAPACITY,
        Math.max(MIN_ROOM_CAPACITY, Math.round(value)),
      );
    }
  }
  return MAX_ROOM_CAPACITY;
}

function readInteger(
  value: unknown,
  min: number,
  max: number,
  fallback: number,
): number {
  if (typeof value !== "number" || !Number.isFinite(value)) return fallback;
  return Math.min(max, Math.max(min, Math.round(value)));
}

type SettingsPatchResult =
  | { ok: true; settings: RoomSettings }
  | { ok: false; reason: string };

function readSettingsPatch(
  payload: unknown,
  current: RoomSettings,
  capacity: number,
): SettingsPatchResult {
  if (!payload || typeof payload !== "object" || Array.isArray(payload)) {
    return { ok: false, reason: "invalid" };
  }

  const record = payload as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length === 0) return { ok: false, reason: "empty" };
  if (keys.some((key) => !SETTINGS_KEYS.has(key))) {
    return { ok: false, reason: "invalid" };
  }

  const next: RoomSettings = { ...current };

  if ("layoutId" in record) {
    if (
      typeof record.layoutId !== "string" ||
      !SOLO_LAYOUTS.has(record.layoutId)
    ) {
      return { ok: false, reason: "invalid" };
    }
    next.layoutId = record.layoutId as RoomSettings["layoutId"];
  }

  if ("frameId" in record) {
    if (
      typeof record.frameId !== "string" ||
      record.frameId.length < 1 ||
      record.frameId.length > 64
    ) {
      return { ok: false, reason: "invalid" };
    }
    next.frameId = record.frameId;
  }

  if ("shotsCount" in record) {
    if (
      typeof record.shotsCount !== "number" ||
      !Number.isInteger(record.shotsCount) ||
      record.shotsCount < 1 ||
      record.shotsCount > 8
    ) {
      return { ok: false, reason: "invalid" };
    }
    next.shotsCount = record.shotsCount;
  }

  if ("countdownSec" in record) {
    if (
      typeof record.countdownSec !== "number" ||
      !Number.isInteger(record.countdownSec) ||
      record.countdownSec < 1 ||
      record.countdownSec > 10
    ) {
      return { ok: false, reason: "invalid" };
    }
    next.countdownSec = record.countdownSec;
  }

  if ("composition" in record) {
    if (
      record.composition !== "split" &&
      record.composition !== "rotate"
    ) {
      return { ok: false, reason: "invalid" };
    }
    if (record.composition === "rotate" && capacity < 4) {
      return { ok: false, reason: "duo-rotate" };
    }
    next.composition = record.composition;
  }

  return { ok: true, settings: next };
}

function readJoin(
  payload: unknown,
): { code: string; clientId: string; name?: string } | null {
  if (!payload || typeof payload !== "object") return null;
  const record = payload as Record<string, unknown>;
  const code =
    typeof record.code === "string" ? normalizeRoomCode(record.code) : "";
  const clientId =
    typeof record.clientId === "string" ? record.clientId.trim() : "";
  if (!isValidRoomCode(code)) return null;
  if (clientId.length < 8 || clientId.length > 128) return null;
  const name = typeof record.name === "string" ? record.name : undefined;
  return { code, clientId, name };
}

function socketData(socket: Socket): SocketData {
  return socket.data as SocketData;
}

export function createSignalingServer(
  options: SignalingOptions = {},
): SignalingServer {
  const origins =
    options.clientOrigins && options.clientOrigins.length > 0
      ? options.clientOrigins
      : ["http://localhost:3000"];
  const rooms = new RoomRegistry({ ttlMs: options.ttlMs, now: options.now });

  const httpServer = createServer((request, response) => {
    const origin = allowedOrigin(request.headers.origin, origins);
    if (origin) {
      response.setHeader("Access-Control-Allow-Origin", origin);
      response.setHeader("Vary", "Origin");
    }

    if (request.method === "OPTIONS") {
      response.setHeader("Access-Control-Allow-Methods", "GET, OPTIONS");
      response.setHeader("Access-Control-Allow-Headers", "Content-Type");
      response.statusCode = 204;
      response.end();
      return;
    }

    const url = new URL(request.url ?? "/", "http://localhost");

    if (request.method === "GET" && url.pathname === HEALTH_PATH) {
      sendJson(response, 200, {
        ok: true,
        rooms: rooms.size(),
        media: false,
      });
      return;
    }

    if (request.method === "GET" && url.pathname === ICE_PATH) {
      sendJson(response, 200, { iceServers: buildIceServers(process.env) });
      return;
    }

    sendJson(response, 404, { ok: false, error: "not-found" });
  });

  const io = new Server(httpServer, {
    cors: {
      origin: origins.includes("*") ? "*" : origins,
      methods: ["GET", "POST"],
    },
    // Signaling payloads are small; refuse anything that looks like media.
    maxHttpBufferSize: 96 * 1024,
    pingInterval: 10_000,
    pingTimeout: 20_000,
  });

  const snapshotFor = (code: string) => {
    const room = rooms.get(code);
    return room ? rooms.snapshot(room) : null;
  };

  const leaveRoom = (socket: Socket) => {
    const data = socketData(socket);
    const code = data.roomCode;
    if (!code) return;
    data.roomCode = undefined;

    socket.leave(code);
    const member = rooms.leave(code, socket.id);
    if (!member) return;

    socket.to(code).emit("peer:left", { id: socket.id });
    const snapshot = snapshotFor(code);
    if (snapshot) io.to(code).emit("room:state", snapshot);
  };

  io.on("connection", (socket) => {
    socket.on("room:create", (payload: unknown, ack: unknown) => {
      if (typeof ack !== "function") return;
      const respond = ack as (result: CreateAck) => void;
      const capacity = readCapacity(payload);

      try {
        const code = newRoomCode((candidate) => rooms.has(candidate));
        rooms.create(code, capacity);
        respond({ ok: true, code, capacity });
      } catch {
        respond({ ok: false, reason: "server-busy" });
      }
    });

    socket.on("room:join", (payload: unknown, ack: unknown) => {
      if (typeof ack !== "function") return;
      const respond = ack as (result: JoinAck) => void;
      const input = readJoin(payload);
      if (!input) {
        respond({ ok: false, reason: "invalid" });
        return;
      }

      // Joining a second room leaves the first rather than appearing twice.
      leaveRoom(socket);

      const result = rooms.join(input.code, {
        id: socket.id,
        clientId: input.clientId,
        name: input.name,
      });
      if (!result.ok) {
        respond({
          ok: false,
          reason: result.reason,
          capacity: rooms.get(input.code)?.capacity,
        });
        return;
      }

      const data = socketData(socket);
      data.roomCode = input.code;
      data.clientId = input.clientId;
      socket.join(input.code);

      if (result.replacedId) {
        // Tell the room the old socket is gone, then stand it down so its own
        // disconnect cannot remove the replacement.
        socket.to(input.code).emit("peer:left", { id: result.replacedId });
        const previous = io.sockets.sockets.get(result.replacedId);
        if (previous && previous.id !== socket.id) {
          socketData(previous).roomCode = undefined;
          previous.leave(input.code);
          // Keep the socket connected so its client can stand down cleanly
          // instead of auto-reconnecting and stealing the seat back.
          previous.emit("session:replaced");
        }
      }

      const participant = {
        id: result.member.id,
        name: result.member.name,
        ready: result.member.ready,
      };

      socket
        .to(input.code)
        .emit("peer:joined", { participant });

      const snapshot = rooms.snapshot(result.room);
      const activeCapture =
        result.room.capture && result.room.capture.until > Date.now()
          ? result.room.capture.event
          : undefined;
      respond({
        ok: true,
        selfId: socket.id,
        participant,
        room: snapshot,
        ...(activeCapture ? { capture: activeCapture } : {}),
      });
      io.to(input.code).emit("room:state", snapshot);
    });

    socket.on("room:leave", (ack: unknown) => {
      leaveRoom(socket);
      if (typeof ack === "function") ack({ ok: true });
    });

    socket.on("peer:ready", (payload: unknown) => {
      const data = socketData(socket);
      const code = data.roomCode;
      if (!code) return;
      const ready =
        Boolean(payload) &&
        typeof payload === "object" &&
        (payload as { ready?: unknown }).ready === true;

      if (!rooms.setReady(code, socket.id, ready)) return;
      socket.to(code).emit("peer:ready", { id: socket.id, ready });
      const snapshot = snapshotFor(code);
      if (snapshot) io.to(code).emit("room:state", snapshot);
    });

    /**
     * Host-only strip selection. The payload is whitelisted so the service can
     * only ever store layout/frame/timing choices — never frame or photo data.
     */
    socket.on("settings:update", (payload: unknown, ack: unknown) => {
      if (typeof ack !== "function") return;
      const respond = ack as (result: SettingsUpdateAck) => void;
      const code = socketData(socket).roomCode;
      const room = code ? rooms.get(code) : undefined;
      if (!code || !room) {
        respond({ ok: false, reason: "not-in-room" });
        return;
      }
      if (room.hostId !== socket.id) {
        respond({ ok: false, reason: "not-host" });
        return;
      }
      if (room.capture && room.capture.until > Date.now()) {
        respond({ ok: false, reason: "locked" });
        return;
      }

      const result = readSettingsPatch(payload, room.settings, room.capacity);
      if (!result.ok) {
        respond({ ok: false, reason: result.reason });
        return;
      }

      room.settings = result.settings;
      rooms.touch(code);
      const snapshot = rooms.snapshot(room);
      io.to(code).emit("room:state", snapshot);
      respond({ ok: true, settings: snapshot.settings });
    });

    socket.on("settings:suggest", (payload: unknown) => {
      const code = socketData(socket).roomCode;
      const room = code ? rooms.get(code) : undefined;
      if (!code || !room) return;
      if (!payload || typeof payload !== "object") return;
      const frameId = (payload as { frameId?: unknown }).frameId;
      if (typeof frameId !== "string" || frameId.length < 1 || frameId.length > 64) {
        return;
      }
      const suggestion: FrameSuggestion = {
        participantId: socket.id,
        frameId,
      };
      io.to(code).emit("settings:suggestion", suggestion);
    });

    /**
     * The host broadcasts one server-synced T0. No frames are involved: this
     * only tells every browser when to capture on its local clock.
     */
    socket.on("capture:start", (payload: unknown, ack: unknown) => {
      if (typeof ack !== "function") return;
      const respond = ack as (result: CaptureStartAck) => void;
      const data = socketData(socket);
      const code = data.roomCode;
      const room = code ? rooms.get(code) : undefined;
      if (!code || !room) {
        respond({ ok: false, reason: "not-in-room" });
        return;
      }
      if (room.hostId !== socket.id) {
        respond({ ok: false, reason: "not-host" });
        return;
      }

      const record =
        payload && typeof payload === "object"
          ? (payload as Record<string, unknown>)
          : {};
      const shots = readInteger(record.shots, 1, 8, 4);
      const leadMs = readInteger(record.leadMs, 500, 15_000, 2_000);
      const intervalMs = readInteger(record.intervalMs, 800, 20_000, 2_500);
      const startAt = Date.now() + leadMs;
      const event: CaptureStartedEvent = {
        startAt,
        shots,
        intervalMs,
        participants: rooms.snapshot(room).participants,
        settings: { ...room.settings },
      };

      room.capture = {
        event,
        until: startAt + shots * intervalMs + CAPTURE_ACTIVE_GRACE_MS,
      };
      rooms.touch(code);
      io.to(code).emit("capture:started", event);
      respond({ ok: true, startAt });
    });

    socket.on("signal", (payload: unknown) => {
      const data = socketData(socket);
      const code = data.roomCode;
      if (!code || !payload || typeof payload !== "object") return;

      const record = payload as Record<string, unknown>;
      const to = typeof record.to === "string" ? record.to : "";
      const room = rooms.get(code);
      if (!to || to === socket.id || !room?.participants.has(to)) return;

      const signal = sanitizeSignal(record.data);
      if (!signal) return;

      rooms.touch(code);
      io.to(to).emit("signal", { from: socket.id, data: signal });
    });

    socket.on("time:sync", (payload: unknown, ack: unknown) => {
      if (typeof ack !== "function") return;
      const respond = ack as (result: TimeSyncAck) => void;
      const t0 =
        payload &&
        typeof payload === "object" &&
        typeof (payload as { t0?: unknown }).t0 === "number"
          ? (payload as { t0: number }).t0
          : Date.now();
      respond({ t0, t1: Date.now(), serverTime: Date.now() });
    });

    socket.on("disconnect", () => {
      leaveRoom(socket);
    });
  });

  const sweepTimer = setInterval(() => {
    rooms.sweep();
  }, SWEEP_INTERVAL_MS);
  sweepTimer.unref();

  const close = () =>
    new Promise<void>((resolve) => {
      clearInterval(sweepTimer);
      io.close(() => resolve());
    });

  return { httpServer, io, rooms, close };
}
