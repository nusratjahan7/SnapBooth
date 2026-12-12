import assert from "node:assert/strict";
import { test } from "node:test";
import { sanitizeSignal, MAX_SIGNAL_BYTES } from "./signal.ts";

test("accepts SDP descriptions and ICE candidates", () => {
  const offer = sanitizeSignal({
    description: { type: "offer", sdp: "v=0\r\no=- 1 2 IN IP4 127.0.0.1" },
  });
  assert.deepEqual(offer, {
    description: { type: "offer", sdp: "v=0\r\no=- 1 2 IN IP4 127.0.0.1" },
  });

  const candidate = sanitizeSignal({
    candidate: {
      candidate: "candidate:1 1 udp 2122260223 192.168.0.1 5000 typ host",
      sdpMid: "0",
      sdpMLineIndex: 0,
    },
  });
  assert.deepEqual(candidate, {
    candidate: {
      candidate: "candidate:1 1 udp 2122260223 192.168.0.1 5000 typ host",
      sdpMid: "0",
      sdpMLineIndex: 0,
    },
  });
});

test("drops anything that could carry media", () => {
  assert.equal(
    sanitizeSignal({ dataUrl: "data:image/png;base64,AAAA", type: "photo" }),
    null,
  );
  assert.equal(
    sanitizeSignal({
      description: { type: "offer", sdp: "v=0" },
      image: "AAAA",
    }),
    null,
  );
  assert.equal(sanitizeSignal({ media: "stream" }), null);
  assert.equal(sanitizeSignal("photo"), null);
  assert.equal(sanitizeSignal(null), null);
});

test("rejects malformed descriptions and extra keys", () => {
  assert.equal(sanitizeSignal({ description: { type: "nope", sdp: "v=0" } }), null);
  assert.equal(sanitizeSignal({ description: { type: "offer" } }), null);
  assert.equal(
    sanitizeSignal({ description: { type: "offer", sdp: "v=0", photo: "x" } }),
    null,
  );
  assert.equal(sanitizeSignal({ candidate: { sdpMid: "0" } }), null);
  assert.equal(sanitizeSignal({ candidate: { candidate: 42 } }), null);
});

test("rejects payloads larger than the signaling budget", () => {
  const oversized = sanitizeSignal({
    description: { type: "offer", sdp: "x".repeat(MAX_SIGNAL_BYTES + 16) },
  });
  assert.equal(oversized, null);
});
