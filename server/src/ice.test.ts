import assert from "node:assert/strict";
import { test } from "node:test";
import { buildIceServers, DEFAULT_STUN_URLS, parseUrlList } from "./ice.ts";

test("falls back to public STUN when nothing is configured", () => {
  assert.deepEqual(buildIceServers({}), [{ urls: DEFAULT_STUN_URLS }]);
});

test("parses comma-separated URL lists", () => {
  assert.deepEqual(parseUrlList(" stun:a:3478 , stun:b:3478 "), [
    "stun:a:3478",
    "stun:b:3478",
  ]);
  assert.deepEqual(parseUrlList(undefined), []);
});

test("adds a TURN relay with its credentials from env", () => {
  const servers = buildIceServers({
    STUN_URLS: "stun:one.example:3478",
    TURN_URLS: "turn:turn.example:3478?transport=udp,turns:turn.example:5349",
    TURN_USERNAME: "guest",
    TURN_CREDENTIAL: "s3cret",
  });

  assert.deepEqual(servers, [
    { urls: ["stun:one.example:3478"] },
    {
      urls: [
        "turn:turn.example:3478?transport=udp",
        "turns:turn.example:5349",
      ],
      username: "guest",
      credential: "s3cret",
    },
  ]);
});
