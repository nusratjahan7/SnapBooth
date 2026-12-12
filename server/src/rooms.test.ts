import assert from "node:assert/strict";
import { test } from "node:test";
import {
  clampCapacity,
  cleanName,
  RoomRegistry,
  type JoinResult,
} from "./rooms.ts";

function mustJoin(result: JoinResult) {
  assert.equal(result.ok, true);
  if (!result.ok) throw new Error("expected join to succeed");
  return result;
}

test("rooms accept up to capacity and reject the next guest", () => {
  const rooms = new RoomRegistry();
  rooms.create("abcdefgh", 2);

  mustJoin(rooms.join("abcdefgh", { id: "s1", clientId: "client-1" }));
  const second = mustJoin(
    rooms.join("abcdefgh", { id: "s2", clientId: "client-2" }),
  );
  assert.equal(second.room.participants.size, 2);

  const third = rooms.join("abcdefgh", { id: "s3", clientId: "client-3" });
  assert.equal(third.ok, false);
  if (!third.ok) assert.equal(third.reason, "full");
});

test("the first guest hosts, and hosting passes on when they leave", () => {
  const rooms = new RoomRegistry();
  rooms.create("abcdefgh", 4);
  const a = mustJoin(rooms.join("abcdefgh", { id: "s1", clientId: "client-1" }));
  const b = mustJoin(rooms.join("abcdefgh", { id: "s2", clientId: "client-2" }));
  const c = mustJoin(rooms.join("abcdefgh", { id: "s3", clientId: "client-3" }));

  assert.equal(a.room.hostId, "s1");
  assert.equal(rooms.snapshot(a.room).hostId, "s1");

  rooms.leave("abcdefgh", b.member.id);
  assert.equal(rooms.get("abcdefgh")?.hostId, "s1");

  rooms.leave("abcdefgh", a.member.id);
  assert.equal(rooms.get("abcdefgh")?.hostId, c.member.id);

  rooms.leave("abcdefgh", c.member.id);
  assert.equal(rooms.get("abcdefgh")?.hostId, null);
});

test("a reconnect with the same client id replaces the old socket", () => {
  const rooms = new RoomRegistry();
  rooms.create("abcdefgh", 4);
  const first = mustJoin(
    rooms.join("abcdefgh", { id: "s1", clientId: "client-1" }),
  );
  rooms.setReady("abcdefgh", first.member.id, true);
  mustJoin(rooms.join("abcdefgh", { id: "s2", clientId: "client-2" }));

  const reconnected = mustJoin(
    rooms.join("abcdefgh", { id: "s1-new", clientId: "client-1" }),
  );

  assert.equal(reconnected.replacedId, "s1");
  assert.equal(reconnected.member.ready, true);
  assert.equal(rooms.get("abcdefgh")?.hostId, "s1-new");
  assert.equal(rooms.get("abcdefgh")?.participants.size, 2);

  // The retired socket's late disconnect must not remove the replacement.
  assert.equal(rooms.leave("abcdefgh", "s1"), null);
  assert.equal(rooms.get("abcdefgh")?.participants.has("s1-new"), true);
});

test("guests get friendly, bounded names", () => {
  assert.equal(cleanName("  Ada   Lovelace "), "Ada Lovelace");
  assert.equal(cleanName("line\nbreak"), "line break");
  assert.equal(cleanName(""), null);
  assert.equal(cleanName("x".repeat(80))?.length, 24);

  const rooms = new RoomRegistry();
  rooms.create("abcdefgh", 4);
  const guest = mustJoin(
    rooms.join("abcdefgh", { id: "s1", clientId: "client-1" }),
  );
  assert.equal(guest.member.name, "Guest 1");
});

test("only empty rooms expire after the inactivity window", () => {
  let now = 0;
  const rooms = new RoomRegistry({ ttlMs: 3_600_000, now: () => now });
  rooms.create("abcdefgh", 4);
  rooms.join("abcdefgh", { id: "s1", clientId: "client-1" });

  now = 3_000_000;
  assert.deepEqual(rooms.sweep(), [], "occupied rooms never expire");

  rooms.leave("abcdefgh", "s1");
  now += 3_599_999;
  assert.deepEqual(rooms.sweep(), [], "still inside the hour");

  now += 1;
  assert.deepEqual(rooms.sweep(), ["abcdefgh"]);
  assert.equal(rooms.has("abcdefgh"), false);
});

test("capacity is clamped to the Duo/Squad range", () => {
  assert.equal(clampCapacity(0), 2);
  assert.equal(clampCapacity(3), 3);
  assert.equal(clampCapacity(9), 4);
  assert.equal(clampCapacity(Number.NaN), 4);

  const rooms = new RoomRegistry();
  rooms.create("abcdefgh", 99);
  assert.equal(rooms.get("abcdefgh")?.capacity, 4);
});

test("joining an unknown room reports not-found", () => {
  const rooms = new RoomRegistry();
  const result = rooms.join("abcdefgh", { id: "s1", clientId: "client-1" });
  assert.equal(result.ok, false);
  if (!result.ok) assert.equal(result.reason, "not-found");
});
