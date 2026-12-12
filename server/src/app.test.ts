import assert from "node:assert/strict";
import { test } from "node:test";
import { io as connectClient, type Socket } from "socket.io-client";
import type {
  CreateAck,
  IceResponse,
  JoinAck,
  RoomSnapshot,
  TimeSyncAck,
} from "../../lib/together/protocol.ts";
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
