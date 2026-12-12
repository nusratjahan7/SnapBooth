import assert from "node:assert/strict";
import { test } from "node:test";
import { iceServersFromResponse, FALLBACK_ICE_SERVERS } from "./ice.ts";
import {
  isValidRoomCode,
  normalizeRoomCode,
  ROOM_CODE_LENGTH,
} from "./protocol.ts";

test("room codes are eight unambiguous lowercase characters", () => {
  assert.equal(ROOM_CODE_LENGTH, 8);
  assert.equal(isValidRoomCode("k7m2p9qa"), true);
  assert.equal(isValidRoomCode("23456789"), true);
  assert.equal(isValidRoomCode("K7M2P9QA"), false);
  assert.equal(isValidRoomCode("k7m2p9q"), false);
  assert.equal(isValidRoomCode("k7m2p9qaa"), false);
  assert.equal(isValidRoomCode("k7m2p9q!"), false);
  assert.equal(isValidRoomCode(undefined), false);
  assert.equal(normalizeRoomCode("  K7M2P9QA "), "k7m2p9qa");
});

test("ICE parsing keeps valid servers and falls back otherwise", () => {
  assert.deepEqual(iceServersFromResponse(null), FALLBACK_ICE_SERVERS);
  assert.deepEqual(iceServersFromResponse({}), FALLBACK_ICE_SERVERS);
  assert.deepEqual(
    iceServersFromResponse({ iceServers: [] }),
    FALLBACK_ICE_SERVERS,
  );

  const servers = iceServersFromResponse({
    iceServers: [
      { urls: "stun:stun.example:3478" },
      {
        urls: ["turn:turn.example:3478"],
        username: "guest",
        credential: "secret",
      },
      { urls: 42 },
      null,
    ],
  });
  assert.deepEqual(servers, [
    { urls: "stun:stun.example:3478" },
    {
      urls: ["turn:turn.example:3478"],
      username: "guest",
      credential: "secret",
    },
  ]);
});
