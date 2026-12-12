import assert from "node:assert/strict";
import { test } from "node:test";
import { io as connectClient, type Socket } from "socket.io-client";
import type {
  CaptureStartAck,
  CaptureStartedEvent,
  CreateAck,
  IceResponse,
  JoinAck,
  RoomSnapshot,
  TimeSyncAck,
} from "../../lib/together/protocol.ts";
import { DEFAULT_ROOM_SETTINGS } from "../../lib/together/protocol.ts";
import { createSignalingServer, type SignalingServer } from "./app.ts";

async function startServer(): Promise<{ server: SignalingServer; url: string }> {
  const server = createSignalingServer({
    clientOrigins: ["*"],
    ttlMs: 60_000,
  });
  await new Promise<void>((resolve) => {
    server.httpServer.listen(0, "127.0.0.1", resolve);
  });
  const address = server.httpServer.address();
  const port = typeof address === "object" && address ? address.port : 0;
  assert.ok(port > 0);
  return { server, url: `http://127.0.0.1:${port}` };
}

function connect(url: string): Promise<Socket> {
  return new Promise((resolve, reject) => {
    const socket = connectClient(url, {
      transports: ["websocket"],
      forceNew: true,
      reconnection: false,
    });
    socket.once("connect", () => resolve(socket));
    socket.once("connect_error", reject);
  });
}

function ask<T>(socket: Socket, event: string, payload?: unknown): Promise<T> {
  return new Promise((resolve) => {
    socket.emit(event, payload, (result: T) => resolve(result));
  });
}

function mustJoin(result: JoinAck) {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error("expected join to succeed");
  return result;
}

async function createRoom(socket: Socket, capacity = 4): Promise<string> {
  const ack = await ask<CreateAck>(socket, "room:create", { capacity });
  assert.equal(ack.ok, true);
  if (!ack.ok) throw new Error("expected room creation to succeed");
  return ack.code;
}

function waitFor<T>(
  socket: Socket,
  event: string,
  ms = 500,
): Promise<T | null> {
  return new Promise((resolve) => {
    const timer = setTimeout(() => resolve(null), ms);
    socket.once(event, (payload: T) => {
      clearTimeout(timer);
      resolve(payload);
    });
  });
}

test("guests join, see the roster, and relay signaling only", async () => {
  const { server, url } = await startServer();
  const a = await connect(url);
  const b = await connect(url);
  try {
    const code = await createRoom(a);
    const ja = mustJoin(
      await ask<JoinAck>(a, "room:join", {
        code,
        clientId: "client-aaaa-0001",
      }),
    );
    assert.equal(ja.room.participants.length, 1);
    assert.equal(ja.room.hostId, ja.selfId);

    const jb = mustJoin(
      await ask<JoinAck>(b, "room:join", {
        code,
        clientId: "client-bbbb-0002",
      }),
    );
    assert.equal(jb.room.participants.length, 2);
    assert.equal(jb.room.hostId, ja.selfId);

    const received = waitFor<{ from: string; data: unknown }>(a, "signal");
    b.emit("signal", {
      to: ja.selfId,
      data: { description: { type: "offer", sdp: "v=0" } },
    });
    const event = await received;
    assert.ok(event);
    assert.equal(event.from, jb.selfId);
    assert.deepEqual(event.data, {
      description: { type: "offer", sdp: "v=0" },
    });
  } finally {
    a.disconnect();
    b.disconnect();
    await server.close();
  }
});

test("a fifth guest is turned away with room-full", async () => {
  const { server, url } = await startServer();
  const sockets: Socket[] = [];
  try {
    for (let index = 0; index < 5; index += 1) {
      sockets.push(await connect(url));
    }
    const code = await createRoom(sockets[0]!, 4);
    for (let index = 0; index < 4; index += 1) {
      mustJoin(
        await ask<JoinAck>(sockets[index]!, "room:join", {
          code,
          clientId: `client-000${index}-${index}`,
        }),
      );
    }

    const fifth = await ask<JoinAck>(sockets[4]!, "room:join", {
      code,
      clientId: "client-0005-5",
    });
    assert.equal(fifth.ok, false);
    if (!fifth.ok) assert.equal(fifth.reason, "full");
  } finally {
    for (const socket of sockets) socket.disconnect();
    await server.close();
  }
});

test("reconnecting with the same client id keeps the seat and host badge", async () => {
  const { server, url } = await startServer();
  const first = await connect(url);
  const replacement = await connect(url);
  try {
    const code = await createRoom(first);
    const joined = mustJoin(
      await ask<JoinAck>(first, "room:join", {
        code,
        clientId: "client-same-0001",
      }),
    );

    const readyState = waitFor<RoomSnapshot>(first, "room:state");
    first.emit("peer:ready", { ready: true });
    const state = await readyState;
    assert.equal(state?.participants[0]?.ready, true);

    const replacedNotice = new Promise<boolean>((resolve) => {
      const timer = setTimeout(() => resolve(false), 500);
      first.once("session:replaced", () => {
        clearTimeout(timer);
        resolve(true);
      });
    });
    const again = mustJoin(
      await ask<JoinAck>(replacement, "room:join", {
        code,
        clientId: "client-same-0001",
      }),
    );
    assert.equal(
      await replacedNotice,
      true,
      "the replaced tab is told to stand down",
    );
    assert.equal(again.selfId, replacement.id);
    assert.equal(again.room.participants.length, 1);
    assert.equal(again.room.hostId, replacement.id);
    assert.equal(again.participant.ready, true);
    assert.notEqual(again.selfId, joined.selfId);
  } finally {
    first.disconnect();
    replacement.disconnect();
    await server.close();
  }
});

test("media-shaped signal payloads never reach the other browser", async () => {
  const { server, url } = await startServer();
  const a = await connect(url);
  const b = await connect(url);
  try {
    const code = await createRoom(a);
    mustJoin(
      await ask<JoinAck>(a, "room:join", { code, clientId: "client-aaaa-0001" }),
    );
    const jb = mustJoin(
      await ask<JoinAck>(b, "room:join", { code, clientId: "client-bbbb-0002" }),
    );

    const leaked = waitFor(b, "signal", 300);
    a.emit("signal", {
      to: jb.selfId,
      data: {
        type: "photo",
        dataUrl: "data:image/png;base64,AAAA",
      },
    });
    assert.equal(await leaked, null);
  } finally {
    a.disconnect();
    b.disconnect();
    await server.close();
  }
});

test("the host broadcasts one capture start and no frames", async () => {
  const { server, url } = await startServer();
  const a = await connect(url);
  const b = await connect(url);
  const late = await connect(url);
  try {
    const code = await createRoom(a);
    mustJoin(
      await ask<JoinAck>(a, "room:join", {
        code,
        clientId: "client-capture-01",
      }),
    );
    mustJoin(
      await ask<JoinAck>(b, "room:join", {
        code,
        clientId: "client-capture-02",
      }),
    );

    const started = waitFor<CaptureStartedEvent>(b, "capture:started");
    const before = Date.now();
    const ack = await ask<CaptureStartAck>(a, "capture:start", {
      shots: 4,
      leadMs: 1_200,
      intervalMs: 2_000,
    });

    assert.equal(ack.ok, true);
    if (ack.ok) assert.ok(ack.startAt >= before + 1_000);

    const event = await started;
    assert.ok(event);
    assert.equal(event.shots, 4);
    assert.equal(event.intervalMs, 2_000);
    assert.ok(event.startAt >= before + 1_000);
    assert.equal(event.participants.length, 2);

    // Only the T0, roster and strip settings cross the signaling service —
    // never pixels.
    assert.deepEqual(Object.keys(event).sort(), [
      "intervalMs",
      "participants",
      "settings",
      "shots",
      "startAt",
    ]);
    assert.deepEqual(Object.keys(event.settings).sort(), [
      "composition",
      "countdownSec",
      "frameId",
      "layoutId",
      "shotsCount",
    ]);
    for (const participant of event.participants) {
      assert.deepEqual(Object.keys(participant).sort(), [
        "id",
        "name",
        "ready",
      ]);
    }

    const denied = await ask<CaptureStartAck>(b, "capture:start", {
      shots: 4,
      leadMs: 1_200,
      intervalMs: 2_000,
    });
    assert.equal(denied.ok, false);
    if (!denied.ok) assert.equal(denied.reason, "not-host");

    // Someone joining mid-round learns the capture is already running.
    const lateJoin = mustJoin(
      await ask<JoinAck>(late, "room:join", {
        code,
        clientId: "client-capture-03",
      }),
    );
    const lateCapture = lateJoin.capture;
    assert.ok(lateCapture, "late joiner receives the active capture");
    if (!lateCapture) throw new Error("missing active capture");
    assert.deepEqual(Object.keys(lateCapture).sort(), [
      "intervalMs",
      "participants",
      "settings",
      "shots",
      "startAt",
    ]);
    assert.equal(lateCapture.participants.length, 2);
    assert.equal(
      lateCapture.participants.some((p) => p.id === lateJoin.selfId),
      false,
      "late joiner is not part of the running capture",
    );
  } finally {
    a.disconnect();
    b.disconnect();
    late.disconnect();
    await server.close();
  }
});

test("host settings sync to guests in under 300ms and late joiners", async () => {
  const { server, url } = await startServer();
  const a = await connect(url);
  const b = await connect(url);
  const late = await connect(url);
  try {
    const code = await createRoom(a);
    const ja = mustJoin(
      await ask<JoinAck>(a, "room:join", { code, clientId: "client-settings-01" }),
    );
    const jb = mustJoin(
      await ask<JoinAck>(b, "room:join", { code, clientId: "client-settings-02" }),
    );

    assert.deepEqual(jb.room.settings, DEFAULT_ROOM_SETTINGS);
    assert.deepEqual(ja.room.settings, DEFAULT_ROOM_SETTINGS);

    const update = {
      layoutId: "grid" as const,
      frameId: "grid-grid1",
      shotsCount: 4,
      countdownSec: 5,
      composition: "split" as const,
    };
    const guestState = waitFor<RoomSnapshot>(b, "room:state", 1_000);
    const started = Date.now();
    const ack = await ask<{ ok: boolean }>(a, "settings:update", update);
    assert.equal(ack.ok, true);

    const broadcast = await guestState;
    assert.ok(broadcast, "guest receives the new settings");
    assert.ok(
      Date.now() - started < 300,
      "settings reach the guest in under 300ms",
    );
    assert.deepEqual(broadcast.settings, update);

    const denied = await ask<{ ok: boolean; reason?: string }>(
      b,
      "settings:update",
      { countdownSec: 3 },
    );
    assert.equal(denied.ok, false);
    assert.equal(denied.reason, "not-host");

    const smuggled = await ask<{ ok: boolean; reason?: string }>(
      a,
      "settings:update",
      { photo: "data:image/jpeg;base64,AAAA" },
    );
    assert.equal(smuggled.ok, false);
    assert.equal(smuggled.reason, "invalid");

    const lateJoin = mustJoin(
      await ask<JoinAck>(late, "room:join", {
        code,
        clientId: "client-settings-03",
      }),
    );
    assert.deepEqual(lateJoin.room.settings, update);
  } finally {
    a.disconnect();
    b.disconnect();
    late.disconnect();
    await server.close();
  }
});

test("settings lock during a capture and survive a host handoff", async () => {
  const { server, url } = await startServer();
  const a = await connect(url);
  const b = await connect(url);
  try {
    const code = await createRoom(a);
    mustJoin(
      await ask<JoinAck>(a, "room:join", { code, clientId: "client-lock-01" }),
    );
    mustJoin(
      await ask<JoinAck>(b, "room:join", { code, clientId: "client-lock-02" }),
    );

    const startAck = await ask<CaptureStartAck>(a, "capture:start", {
      shots: 4,
      leadMs: 1_000,
      intervalMs: 2_000,
    });
    assert.equal(startAck.ok, true);

    const locked = await ask<{ ok: boolean; reason?: string }>(
      a,
      "settings:update",
      { countdownSec: 5 },
    );
    assert.equal(locked.ok, false);
    assert.equal(locked.reason, "locked");

    // A fresh room for the handoff path (the previous one is locked).
    const code2 = await createRoom(a);
    mustJoin(
      await ask<JoinAck>(a, "room:join", { code: code2, clientId: "client-hand-01" }),
    );
    const jb2 = mustJoin(
      await ask<JoinAck>(b, "room:join", { code: code2, clientId: "client-hand-02" }),
    );
    const updated = await ask<{ ok: boolean }>(a, "settings:update", {
      frameId: "classic-frame2",
      countdownSec: 5,
    });
    assert.equal(updated.ok, true);

    const hostChanged = new Promise<RoomSnapshot>((resolve) => {
      const handler = (snapshot: RoomSnapshot) => {
        if (snapshot.hostId === jb2.selfId) {
          b.off("room:state", handler);
          resolve(snapshot);
        }
      };
      b.on("room:state", handler);
    });
    a.disconnect();
    const afterLeave = await hostChanged;

    assert.equal(afterLeave.hostId, jb2.selfId);
    assert.equal(afterLeave.settings.frameId, "classic-frame2");
    assert.equal(afterLeave.settings.countdownSec, 5);
  } finally {
    a.disconnect();
    b.disconnect();
    await server.close();
  }
});

test("reports server time and serves ICE config over HTTP", async () => {
  const { server, url } = await startServer();
  const a = await connect(url);
  try {
    const before = Date.now();
    const ack = await ask<TimeSyncAck>(a, "time:sync", { t0: before });
    assert.equal(ack.t0, before);
    assert.ok(ack.serverTime >= before);
    assert.ok(ack.t1 >= ack.t0);

    const ice = await fetch(`${url}/ice`);
    assert.equal(ice.status, 200);
    const body = (await ice.json()) as IceResponse;
    assert.ok(body.iceServers.length >= 1);

    const health = await fetch(`${url}/health`);
    const report = (await health.json()) as { ok: boolean; media: boolean };
    assert.equal(report.ok, true);
    assert.equal(report.media, false);
  } finally {
    a.disconnect();
    await server.close();
  }
});
