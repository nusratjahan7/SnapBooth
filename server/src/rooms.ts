import {
  DEFAULT_ROOM_SETTINGS,
  MAX_ROOM_CAPACITY,
  MIN_ROOM_CAPACITY,
  type CaptureStartedEvent,
  type RoomParticipant,
  type RoomSettings,
  type RoomSnapshot,
} from "../../lib/together/protocol.ts";

export const DEFAULT_ROOM_TTL_MS = 60 * 60 * 1000;
export const MAX_NAME_LENGTH = 24;

export type RoomMember = RoomParticipant & {
  /** Stable per browser tab; survives socket reconnects. */
  clientId: string;
  joinedAt: number;
};

export type Room = {
  code: string;
  capacity: number;
  /** First person in the room; transferred when they leave. */
  hostId: string | null;
  participants: Map<string, RoomMember>;
  createdAt: number;
  lastActiveAt: number;
  /** Layout/frame/capture choices. Settings only — never photos. */
  settings: RoomSettings;
  /**
   * Timing/roster of the capture currently running. No frames are stored —
   * this only lets a late joiner learn that a capture is already in progress.
   */
  capture?: { event: CaptureStartedEvent; until: number };
};

export type JoinInput = {
  /** Socket id for this connection. */
  id: string;
  clientId: string;
  name?: string;
};

export type JoinResult =
  | { ok: true; room: Room; member: RoomMember; replacedId: string | null }
  | { ok: false; reason: "not-found" | "full" };

export type RegistryOptions = {
  ttlMs?: number;
  now?: () => number;
};

export function clampCapacity(value: number): number {
  if (!Number.isFinite(value)) return MAX_ROOM_CAPACITY;
  return Math.min(
    MAX_ROOM_CAPACITY,
    Math.max(MIN_ROOM_CAPACITY, Math.round(value)),
  );
}

/** Keep display names short, single-line and free of control characters. */
export function cleanName(value: string | undefined): string | null {
  if (typeof value !== "string") return null;
  const cleaned = value
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!cleaned) return null;
  return cleaned.slice(0, MAX_NAME_LENGTH);
}

/**
 * In-memory room registry.
 *
 * Only membership is stored — no media, no snapshots, no chat. Rooms stay
 * joinable while empty so a dropped guest can come back, then expire after
 * `ttlMs` with no activity. A room with participants is never swept away.
 */
export class RoomRegistry {
  rooms = new Map<string, Room>();
  ttlMs: number;
  clock: () => number;

  constructor(options: RegistryOptions = {}) {
    this.ttlMs = options.ttlMs ?? DEFAULT_ROOM_TTL_MS;
    this.clock = options.now ?? Date.now;
  }

  size(): number {
    return this.rooms.size;
  }

  has(code: string): boolean {
    return this.rooms.has(code);
  }

  get(code: string): Room | undefined {
    return this.rooms.get(code);
  }

  create(code: string, capacity: number): Room {
    const now = this.clock();
    const room: Room = {
      code,
      capacity: clampCapacity(capacity),
      hostId: null,
      participants: new Map(),
      createdAt: now,
      lastActiveAt: now,
      settings: { ...DEFAULT_ROOM_SETTINGS },
    };
    this.rooms.set(code, room);
    return room;
  }

  touch(code: string): void {
    const room = this.rooms.get(code);
    if (room) room.lastActiveAt = this.clock();
  }

  join(code: string, input: JoinInput): JoinResult {
    const room = this.rooms.get(code);
    if (!room) return { ok: false, reason: "not-found" };
    this.touch(code);

    // A reconnecting client replaces its old socket instead of taking a new
    // seat — otherwise a flaky connection could fill the room with ghosts.
    for (const existing of room.participants.values()) {
      if (existing.clientId !== input.clientId) continue;
      room.participants.delete(existing.id);
      const member: RoomMember = { ...existing, id: input.id };
      room.participants.set(input.id, member);
      if (room.hostId === existing.id) room.hostId = input.id;
      return {
        ok: true,
        room,
        member,
        replacedId: existing.id === input.id ? null : existing.id,
      };
    }

    if (room.participants.size >= room.capacity) {
      return { ok: false, reason: "full" };
    }

    const member: RoomMember = {
      id: input.id,
      clientId: input.clientId,
      name: cleanName(input.name) ?? `Guest ${room.participants.size + 1}`,
      ready: false,
      joinedAt: this.clock(),
    };
    room.participants.set(input.id, member);
    if (room.hostId === null) room.hostId = input.id;
    return { ok: true, room, member, replacedId: null };
  }

  leave(code: string, id: string): RoomMember | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    const member = room.participants.get(id);
    if (!member) return null;

    room.participants.delete(id);
    if (room.hostId === id) {
      const next = room.participants.values().next().value;
      room.hostId = next ? next.id : null;
    }
    this.touch(code);
    return member;
  }

  setReady(code: string, id: string, ready: boolean): RoomMember | null {
    const room = this.rooms.get(code);
    if (!room) return null;
    const member = room.participants.get(id);
    if (!member) return null;
    member.ready = ready;
    this.touch(code);
    return member;
  }

  /** Drop empty rooms whose last activity is older than the TTL. */
  sweep(): string[] {
    const now = this.clock();
    const removed: string[] = [];
    for (const [code, room] of this.rooms) {
      if (room.participants.size > 0) continue;
      if (now - room.lastActiveAt < this.ttlMs) continue;
      this.rooms.delete(code);
      removed.push(code);
    }
    return removed;
  }

  snapshot(room: Room): RoomSnapshot {
    return {
      code: room.code,
      capacity: room.capacity,
      hostId: room.hostId,
      participants: [...room.participants.values()].map((member) => ({
        id: member.id,
        name: member.name,
        ready: member.ready,
      })),
      settings: { ...room.settings },
      serverTime: this.clock(),
    };
  }
}
