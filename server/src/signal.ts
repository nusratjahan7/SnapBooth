import type { SignalData } from "../../lib/together/protocol.ts";

/**
 * Signaling is the only payload the server relays between browsers, and it must
 * stay tiny. Anything that isn't an SDP description or an ICE candidate is
 * dropped — which is also how the service proves it never carries photo data.
 */
export const MAX_SIGNAL_BYTES = 64 * 1024;

const DESCRIPTION_TYPES = new Set([
  "offer",
  "answer",
  "pranswer",
  "rollback",
]);

const DESCRIPTION_KEYS = new Set(["type", "sdp"]);
const CANDIDATE_KEYS = new Set([
  "candidate",
  "sdpMid",
  "sdpMLineIndex",
  "usernameFragment",
]);

function byteLength(value: string): number {
  return new TextEncoder().encode(value).byteLength;
}

export function sanitizeSignal(input: unknown): SignalData | null {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    return null;
  }

  const record = input as Record<string, unknown>;
  const keys = Object.keys(record);
  if (keys.length === 0) return null;
  if (keys.some((key) => key !== "description" && key !== "candidate")) {
    return null;
  }

  let serialized: string;
  try {
    serialized = JSON.stringify(record);
  } catch {
    return null;
  }
  if (byteLength(serialized) > MAX_SIGNAL_BYTES) return null;

  const data: SignalData = {};

  if (record.description !== undefined) {
    const description = record.description;
    if (!description || typeof description !== "object") return null;
    const entry = description as Record<string, unknown>;
    if (Object.keys(entry).some((key) => !DESCRIPTION_KEYS.has(key))) {
      return null;
    }
    if (
      typeof entry.type !== "string" ||
      !DESCRIPTION_TYPES.has(entry.type) ||
      typeof entry.sdp !== "string"
    ) {
      return null;
    }
    data.description = {
      type: entry.type as RTCSdpType,
      sdp: entry.sdp,
    };
  }

  if (record.candidate !== undefined) {
    const candidate = record.candidate;
    if (!candidate || typeof candidate !== "object") return null;
    const entry = candidate as Record<string, unknown>;
    if (Object.keys(entry).some((key) => !CANDIDATE_KEYS.has(key))) {
      return null;
    }
    if (typeof entry.candidate !== "string") return null;

    data.candidate = { candidate: entry.candidate };
    if (typeof entry.sdpMid === "string") {
      data.candidate.sdpMid = entry.sdpMid;
    }
    if (typeof entry.sdpMLineIndex === "number") {
      data.candidate.sdpMLineIndex = entry.sdpMLineIndex;
    }
    if (typeof entry.usernameFragment === "string") {
      data.candidate.usernameFragment = entry.usernameFragment;
    }
  }

  if (!data.description && !data.candidate) return null;
  return data;
}
