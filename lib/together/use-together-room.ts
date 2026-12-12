"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { describeCameraError } from "@/lib/camera/errors";
import { playShutter, primeShutter } from "@/lib/camera/shutter";
import { track } from "@/lib/analytics";
import {
  downloadJpg,
  downloadPng,
  downloadPrintSheet,
  shareFile,
} from "@/lib/export";
import { DEFAULT_LOOK, type FilterId } from "@/lib/filters/types";
import { clearFrameImageCache } from "@/lib/strip/frame-image";
import { getFrame } from "@/lib/strip/frames";
import { useBoothStore } from "@/lib/strip/booth-store";
import { canvasToUrl } from "@/lib/strip/render";
import {
  buildTogetherCells,
  bytesToDataUrl,
  renderTogetherStrip,
  type TogetherFrame,
} from "@/lib/strip/together-render";
import { captureVideoFrame, type CapturedFrame } from "./capture.ts";
import { getClientId } from "./client-id.ts";
import { FALLBACK_ICE_SERVERS, fetchIceServers } from "./ice.ts";
import {
  DEFAULT_ROOM_SETTINGS,
  type CaptureStartedEvent,
  type FrameSuggestion,
  type IceServerConfig,
  type RoomParticipant,
  type RoomSettings,
  type RoomSnapshot,
  type SignalData,
} from "./protocol.ts";
import { createSignalSocket, type SignalSocket } from "./socket.ts";

export type RoomStatus =
  | "connecting"
  | "joining"
  | "opening-camera"
  | "joined"
  | "reconnecting"
  | "full"
  | "not-found"
  | "error";

export type CapturePhase =
  | "idle"
  | "waiting"
  | "countdown"
  | "composing"
  | "complete";

export type CaptureView = {
  phase: CapturePhase;
  shotCount: number;
  shotIndex: number;
  countdown: number | null;
  /** False when this guest joined after the capture had already started. */
  included: boolean;
  stripUrl: string | null;
  skewMs: number | null;
  failures: number;
  missingSelf: boolean;
  error: string | null;
  /** Local captured frames, newest last, for the capture rail. */
  thumbs: string[];
};

export type TogetherExportFormat = "png" | "jpg" | "print" | "share";

export type TogetherRoom = {
  status: RoomStatus;
  error: string | null;
  selfId: string | null;
  hostId: string | null;
  capacity: number;
  participants: RoomParticipant[];
  settings: RoomSettings;
  settingsError: string | null;
  suggestions: Record<string, string>;
  localFilter: FilterId;
  zoom: number;
  /** True while a countdown/composition makes the settings immutable. */
  settingsLocked: boolean;
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  ready: boolean;
  /** Server clock minus local clock, in ms. */
  serverOffsetMs: number;
  /** Last time-sync round trip, in ms. */
  roundTripMs: number;
  capture: CaptureView;
  toggleReady: () => void;
  retryCamera: () => void;
  startCapture: () => void;
  retakeCapture: () => void;
  updateSettings: (patch: Partial<RoomSettings>) => void;
  suggestFrame: (frameId: string) => void;
  setLocalFilter: (filter: FilterId) => void;
  setZoom: (zoom: number) => void;
  exportStrip: (format: TogetherExportFormat) => Promise<void>;
};

const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: {
    width: { ideal: 1280 },
    height: { ideal: 960 },
    facingMode: { ideal: "user" },
  },
};

/** Lead time before T0, then one shot every interval. */
export const CAPTURE_LEAD_MS = 1_800;
export const CAPTURE_INTERVAL_MS = 2_600;
/** Time for JPEGs to cross the data channels before asking for retries. */
export const CAPTURE_SETTLE_MS = 1_400;
/** Extra time after the single retry request before composing. */
export const CAPTURE_RETRY_MS = 1_600;

const DATA_CHANNEL_LABEL = "snapbooth-frames";
const MAX_FRAME_BYTES = 2 * 1024 * 1024;
const CHUNK_BYTES = 48 * 1024;

type StoredFrame = {
  participantId: string;
  shot: number;
  capturedAt: number;
  width: number;
  height: number;
  bytes: Uint8Array;
};

type FrameMeta = {
  participantId: string;
  shot: number;
  capturedAt: number;
  width: number;
  height: number;
  size: number;
};

type IncomingFrame = {
  meta: FrameMeta;
  data: Uint8Array;
  offset: number;
};

type CaptureSession = {
  startAt: number;
  shots: number;
  intervalMs: number;
  participants: RoomParticipant[];
  settings: RoomSettings;
  included: boolean;
  lastAt: number;
  timers: number[];
  countdownTimer: number | null;
  retried: Set<string>;
};

const initialCapture = (): CaptureView => ({
  phase: "idle",
  shotCount: 4,
  shotIndex: 0,
  countdown: null,
  included: true,
  stripUrl: null,
  skewMs: null,
  failures: 0,
  missingSelf: false,
  error: null,
  thumbs: [],
});

/**
 * One Duo/Squad room: signaling, mesh video, data channels, and the
 * server-synced multi-camera capture.
 *
 * Photos move only over WebRTC data channels. The Socket.IO service carries
 * SDP/ICE, clock sync, and the capture start time — never a frame.
 */
export function useTogetherRoom(code: string): TogetherRoom {
  const [status, setStatus] = useState<RoomStatus>("connecting");
  const [error, setError] = useState<string | null>(null);
  const [selfId, setSelfId] = useState<string | null>(null);
  const [hostId, setHostId] = useState<string | null>(null);
  const [capacity, setCapacity] = useState(4);
  const [participants, setParticipants] = useState<RoomParticipant[]>([]);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [remoteStreams, setRemoteStreams] = useState<
    Record<string, MediaStream>
  >({});
  const [ready, setReady] = useState(false);
  const [serverOffsetMs, setServerOffsetMs] = useState(0);
  const [roundTripMs, setRoundTripMs] = useState(0);
  const [capture, setCapture] = useState<CaptureView>(initialCapture);
  const [settings, setSettings] = useState<RoomSettings>(
    DEFAULT_ROOM_SETTINGS,
  );
  const [settingsError, setSettingsError] = useState<string | null>(null);
  const [suggestions, setSuggestions] = useState<Record<string, string>>({});
  const [localFilter, setLocalFilterState] = useState<FilterId>("original");
  const [zoom, setZoomState] = useState(1);
  const [attempt, setAttempt] = useState(0);

  const socketRef = useRef<SignalSocket | null>(null);
  const readyRef = useRef(false);
  const selfIdRef = useRef<string | null>(null);
  const capacityRef = useRef(4);
  const offsetRef = useRef(0);
  const phaseRef = useRef(capture.phase);
  const settingsRef = useRef<RoomSettings>(DEFAULT_ROOM_SETTINGS);
  const localFilterRef = useRef<FilterId>("original");
  const zoomRef = useRef(1);
  const exportStripRef = useRef<
    ((format: TogetherExportFormat) => Promise<void>) | null
  >(null);

  capacityRef.current = capacity;
  phaseRef.current = capture.phase;
  settingsRef.current = settings;

  const setLocalFilter = useCallback((filter: FilterId) => {
    localFilterRef.current = filter;
    setLocalFilterState(filter);
  }, []);

  const setZoom = useCallback((next: number) => {
    const safe = Math.max(0.5, Math.min(2, next));
    zoomRef.current = safe;
    setZoomState(safe);
  }, []);

  const toggleReady = useCallback(() => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    const next = !readyRef.current;
    readyRef.current = next;
    setReady(next);
    setParticipants((current) =>
      current.map((participant) =>
        participant.id === selfIdRef.current
          ? { ...participant, ready: next }
          : participant,
      ),
    );
    socket.emit("peer:ready", { ready: next });
  }, []);

  const retryCamera = useCallback(() => {
    setAttempt((current) => current + 1);
  }, []);

  const startCapture = useCallback(() => {
    const socket = socketRef.current;
    if (!socket?.connected) return;

    const chosen = settingsRef.current;
    const frame = getFrame(chosen.frameId);
    if (!frame) {
      setCapture((current) => ({
        ...current,
        error: "Choose a frame before starting.",
      }));
      return;
    }
    const shots = Math.min(chosen.shotsCount, frame.windows.length);
    if (shots < 1) {
      setCapture((current) => ({
        ...current,
        error: "This frame has no photo slots.",
      }));
      return;
    }

    const countdown = Math.max(1, Math.min(10, chosen.countdownSec));
    primeShutter();
    setCapture((current) => ({ ...current, error: null }));
    socket.emit(
      "capture:start",
      {
        shots,
        leadMs: countdown * 1000 + 400,
        intervalMs: countdown * 1000 + 1600,
      },
      (result) => {
        if (result.ok) return;
        setCapture((current) => ({
          ...current,
          error:
            result.reason === "not-host"
              ? "Only the host can start the countdown."
              : "Could not start the capture.",
        }));
      },
    );
  }, []);

  const updateSettings = useCallback((patch: Partial<RoomSettings>) => {
    const socket = socketRef.current;
    if (!socket?.connected) return;
    setSettingsError(null);
    socket.emit("settings:update", patch, (result) => {
      if (!result.ok) {
        setSettingsError(
          result.reason === "locked"
            ? "Settings are locked while the strip is being captured."
            : result.reason === "not-host"
              ? "Only the host can change the strip."
              : "That selection isn't available.",
        );
        return;
      }
      setSettings(result.settings);
    });
  }, []);

  const suggestFrame = useCallback((frameId: string) => {
    socketRef.current?.emit("settings:suggest", { frameId });
  }, []);

  const exportStrip = useCallback((format: TogetherExportFormat) => {
    const run = exportStripRef.current;
    if (!run) return Promise.reject(new Error("The strip is not ready."));
    return run(format);
  }, []);

  useEffect(() => {
    let disposed = false;
    let socket: SignalSocket | null = null;
    let local: MediaStream | null = null;
    let acquiring: Promise<MediaStream | null> | null = null;
    let joined = false;
    let replaced = false;
    let syncTimer: number | null = null;
    let iceServers: IceServerConfig[] = FALLBACK_ICE_SERVERS;
    let icePromise: Promise<IceServerConfig[]> = Promise.resolve(
      FALLBACK_ICE_SERVERS,
    );
    let captureVideo: HTMLVideoElement | null = null;
    let session: CaptureSession | null = null;

    const peers = new Map<string, RTCPeerConnection>();
    const pending = new Map<string, RTCIceCandidateInit[]>();
    const channels = new Map<string, RTCDataChannel>();
    const outQueues = new Map<string, Promise<void>>();
    const incoming = new Map<string, IncomingFrame>();
    const frames = new Map<string, StoredFrame>();
    const localFrames = new Map<number, StoredFrame>();

    readyRef.current = false;
    selfIdRef.current = null;
    offsetRef.current = 0;
    setStatus("connecting");
    setError(null);
    setReady(false);
    setParticipants([]);
    setSelfId(null);
    setHostId(null);
    setRemoteStreams({});
    setLocalStream(null);
    setServerOffsetMs(0);
    setRoundTripMs(0);
    setCapture(initialCapture());
    setSettingsError(null);
    setSuggestions({});

    const serverNow = () => Date.now() + offsetRef.current;
    const frameKey = (shot: number, participantId: string) =>
      `${shot}:${participantId}`;

    const clearTimers = (target: CaptureSession | null) => {
      if (!target) return;
      for (const timer of target.timers) window.clearTimeout(timer);
      target.timers = [];
      if (target.countdownTimer !== null) {
        window.clearInterval(target.countdownTimer);
        target.countdownTimer = null;
      }
    };

    const resetCapture = () => {
      if (session) clearTimers(session);
      session = null;
      frames.clear();
      localFrames.clear();
      incoming.clear();
      setCapture(initialCapture());
    };

    const closeChannelResources = (peerId: string) => {
      const channel = channels.get(peerId);
      if (channel) {
        channel.onmessage = null;
        channel.onopen = null;
        channel.onclose = null;
        channel.close();
      }
      channels.delete(peerId);
      outQueues.delete(peerId);
      incoming.delete(peerId);
    };

    const closePeer = (peerId: string) => {
      const peer = peers.get(peerId);
      if (peer) {
        peer.onicecandidate = null;
        peer.ontrack = null;
        peer.close();
      }
      peers.delete(peerId);
      pending.delete(peerId);
      closeChannelResources(peerId);
      setRemoteStreams((current) => {
        if (!(peerId in current)) return current;
        const next = { ...current };
        delete next[peerId];
        return next;
      });
    };

    const closeAllPeers = () => {
      for (const peerId of [...peers.keys()]) closePeer(peerId);
    };

    const sendSignal = (to: string, data: SignalData) => {
      if (disposed || !socket?.connected) return;
      socket.emit("signal", { to, data });
    };

    const sendControl = (
      peerId: string,
      message: Record<string, unknown>,
    ): boolean => {
      const channel = channels.get(peerId);
      if (!channel || channel.readyState !== "open") return false;
      channel.send(JSON.stringify(message));
      return true;
    };

    const queueFrameSend = (peerId: string, frame: StoredFrame) => {
      const channel = channels.get(peerId);
      if (!channel || channel.readyState !== "open") return;

      const previous = outQueues.get(peerId) ?? Promise.resolve();
      const next = previous
        .then(() => {
          const active = channels.get(peerId);
          if (!active || active.readyState !== "open") return;
          active.send(
            JSON.stringify({
              kind: "frame",
              participantId: frame.participantId,
              shot: frame.shot,
              capturedAt: frame.capturedAt,
              width: frame.width,
              height: frame.height,
              size: frame.bytes.length,
            }),
          );
          for (
            let offset = 0;
            offset < frame.bytes.length;
            offset += CHUNK_BYTES
          ) {
            active.send(frame.bytes.slice(offset, offset + CHUNK_BYTES));
          }
        })
        .catch(() => {
          // A closed channel just means this frame will be missing.
        });
      outQueues.set(peerId, next);
    };

    const sendFrameToSession = (frame: StoredFrame) => {
      const current = session;
      if (!current) return;
      for (const participant of current.participants) {
        if (participant.id !== frame.participantId) {
          queueFrameSend(participant.id, frame);
        }
      }
    };

    const storeFrame = (frame: StoredFrame) => {
      frames.set(frameKey(frame.shot, frame.participantId), frame);
      if (frame.participantId === selfIdRef.current) {
        localFrames.set(frame.shot, frame);
      }
    };

    const readFrameMeta = (
      record: Record<string, unknown>,
      peerId: string,
    ): FrameMeta | null => {
      const participantId =
        typeof record.participantId === "string" ? record.participantId : "";
      const shot = typeof record.shot === "number" ? record.shot : -1;
      const capturedAt =
        typeof record.capturedAt === "number" ? record.capturedAt : 0;
      const width = typeof record.width === "number" ? record.width : 0;
      const height = typeof record.height === "number" ? record.height : 0;
      const size = typeof record.size === "number" ? record.size : 0;

      // A peer can only send its own frame.
      if (participantId !== peerId) return null;
      if (shot < 0 || shot >= 8) return null;
      if (width <= 0 || height <= 0) return null;
      if (size <= 0 || size > MAX_FRAME_BYTES) return null;
      return { participantId, shot, capturedAt, width, height, size };
    };

    const handleChannelData = (
      peerId: string,
      payload: string | ArrayBuffer | Blob,
    ) => {
      if (typeof payload === "string") {
        let parsed: unknown;
        try {
          parsed = JSON.parse(payload);
        } catch {
          return;
        }
        if (!parsed || typeof parsed !== "object") return;
        const record = parsed as Record<string, unknown>;

        if (record.kind === "frame") {
          const meta = readFrameMeta(record, peerId);
          if (!meta) return;
          incoming.set(peerId, {
            meta,
            data: new Uint8Array(meta.size),
            offset: 0,
          });
          return;
        }

        if (record.kind === "frame:retry") {
          const shot = typeof record.shot === "number" ? record.shot : -1;
          const localFrame = localFrames.get(shot);
          if (localFrame) queueFrameSend(peerId, localFrame);
        }
        return;
      }

      const partial = incoming.get(peerId);
      if (!partial || !(payload instanceof ArrayBuffer)) return;
      const incomingBytes = new Uint8Array(payload);
      const remaining = partial.meta.size - partial.offset;
      const take = Math.min(incomingBytes.length, remaining);
      partial.data.set(incomingBytes.subarray(0, take), partial.offset);
      partial.offset += take;

      if (partial.offset >= partial.meta.size) {
        incoming.delete(peerId);
        const current = session;
        if (!current) return;
        if (
          !current.participants.some(
            (participant) => participant.id === partial.meta.participantId,
          )
        ) {
          return;
        }
        storeFrame({
          participantId: partial.meta.participantId,
          shot: partial.meta.shot,
          capturedAt: partial.meta.capturedAt,
          width: partial.meta.width,
          height: partial.meta.height,
          bytes: partial.data,
        });
      }
    };

    const wireChannel = (peerId: string, channel: RTCDataChannel) => {
      channel.binaryType = "arraybuffer";
      channels.set(peerId, channel);
      channel.onmessage = (event) => {
        handleChannelData(peerId, event.data as string | ArrayBuffer | Blob);
      };
      channel.onopen = () => {
        // Catch a peer whose channel opened late up on frames already shot.
        const current = session;
        if (!current) return;
        if (!current.participants.some((p) => p.id === peerId)) return;
        for (const frame of localFrames.values()) {
          queueFrameSend(peerId, frame);
        }
      };
      channel.onclose = () => {
        if (channels.get(peerId) === channel) channels.delete(peerId);
      };
    };

    const flushCandidates = async (
      peerId: string,
      peer: RTCPeerConnection,
    ) => {
      if (!peer.remoteDescription) return;
      const queued = pending.get(peerId);
      if (!queued) return;
      pending.delete(peerId);
      for (const candidate of queued) {
        try {
          await peer.addIceCandidate(candidate);
        } catch {
          // A candidate for a closed connection is harmless.
        }
      }
    };

    const createPeer = (
      peerId: string,
      initiator: boolean,
    ): RTCPeerConnection => {
      const existing = peers.get(peerId);
      if (existing) closePeer(peerId);

      const peer = new RTCPeerConnection({ iceServers });
      peers.set(peerId, peer);

      if (local) {
        for (const track of local.getTracks()) peer.addTrack(track, local);
      } else {
        // No camera: still reserve a receive-only video m-line so camera-on
        // peers can send their tracks in the answer.
        peer.addTransceiver("video", { direction: "recvonly" });
      }

      peer.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal(peerId, { candidate: event.candidate.toJSON() });
        }
      };

      peer.ontrack = (event) => {
        if (disposed) return;
        const [stream] = event.streams;
        const remote = stream ?? new MediaStream([event.track]);
        setRemoteStreams((current) => ({ ...current, [peerId]: remote }));
      };

      // Only the offerer opens the channel; the answerer picks it up from
      // `ondatachannel`, so each pair ends up with exactly one data channel.
      peer.ondatachannel = (event) => wireChannel(peerId, event.channel);
      if (initiator) {
        wireChannel(
          peerId,
          peer.createDataChannel(DATA_CHANNEL_LABEL, { ordered: true }),
        );
      }

      return peer;
    };

    const prepareCaptureVideo = async (stream: MediaStream) => {
      if (captureVideo || disposed) return;
      const video = document.createElement("video");
      video.muted = true;
      video.playsInline = true;
      video.autoplay = true;
      video.srcObject = stream;
      video.style.cssText =
        "position:fixed;left:0;top:0;width:2px;height:2px;opacity:0.01;pointer-events:none;z-index:-1;";
      document.body.appendChild(video);

      try {
        await video.play();
      } catch {
        // The muted, srcObject-backed element usually plays without a gesture.
      }

      if (video.readyState < 2) {
        await new Promise<void>((resolve) => {
          const finish = () => {
            window.clearTimeout(timer);
            video.removeEventListener("loadeddata", finish);
            video.removeEventListener("loadedmetadata", finish);
            resolve();
          };
          const timer = window.setTimeout(finish, 1_500);
          video.addEventListener("loadeddata", finish);
          video.addEventListener("loadedmetadata", finish);
        });
      }

      if (disposed) {
        video.remove();
        return;
      }
      captureVideo = video;
    };

    const ensureCamera = async (): Promise<MediaStream | null> => {
      if (local) return local;
      if (acquiring) return acquiring;

      acquiring = (async () => {
        try {
          const stream = await navigator.mediaDevices.getUserMedia(
            CAMERA_CONSTRAINTS,
          );
          if (disposed) {
            for (const track of stream.getTracks()) track.stop();
            return null;
          }
          local = stream;
          setError(null);
          setLocalStream(stream);
          void prepareCaptureVideo(stream);
          return stream;
        } catch (caught) {
          if (!disposed) {
            setError(describeCameraError(caught).body);
          }
          return null;
        } finally {
          acquiring = null;
        }
      })();
      return acquiring;
    };

    const connectTo = async (peerId: string) => {
      if (disposed || peers.has(peerId)) return;
      const peer = createPeer(peerId, true);
      try {
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        if (disposed) return;
        sendSignal(peerId, {
          description: {
            type: peer.localDescription?.type ?? "offer",
            sdp: peer.localDescription?.sdp ?? offer.sdp ?? "",
          },
        });
      } catch {
        closePeer(peerId);
      }
    };

    const handleSignal = async (from: string, data: SignalData) => {
      if (disposed || !socket) return;
      try {
        if (data.description) {
          if (data.description.type === "offer") {
            // Make sure our camera is attached before answering, otherwise
            // the offerer would receive an answer with no video track. A
            // denied camera is still fine: that peer just stays a placeholder.
            if (!local) await ensureCamera();
            if (disposed) return;
            iceServers = await icePromise;
            if (disposed) return;

            const peer = peers.get(from) ?? createPeer(from, false);
            await peer.setRemoteDescription(data.description);
            await flushCandidates(from, peer);
            const answer = await peer.createAnswer();
            await peer.setLocalDescription(answer);
            sendSignal(from, {
              description: {
                type: peer.localDescription?.type ?? "answer",
                sdp: peer.localDescription?.sdp ?? answer.sdp ?? "",
              },
            });
            return;
          }

          const peer = peers.get(from);
          if (
            peer &&
            data.description.type === "answer" &&
            peer.signalingState === "have-local-offer"
          ) {
            await peer.setRemoteDescription(data.description);
            await flushCandidates(from, peer);
          }
          return;
        }

        if (data.candidate) {
          const peer = peers.get(from);
          if (!peer || !peer.remoteDescription) {
            const queued = pending.get(from) ?? [];
            queued.push(data.candidate);
            pending.set(from, queued);
            return;
          }
          await peer.addIceCandidate(data.candidate);
        }
      } catch {
        // Stale or malformed SDP: drop it and wait for the next negotiation.
      }
    };

    const applySnapshot = (snapshot: RoomSnapshot) => {
      if (disposed) return;
      setParticipants(snapshot.participants);
      setHostId(snapshot.hostId);
      setCapacity(snapshot.capacity);
      setSettings(snapshot.settings);
      setSettingsError(null);

      const present = new Set(snapshot.participants.map((entry) => entry.id));
      for (const peerId of [...peers.keys()]) {
        if (!present.has(peerId)) closePeer(peerId);
      }
      const socketId = socket?.id;
      if (joined && socketId && !present.has(socketId)) {
        // The server replaced this socket (for example, a duplicated tab).
        setStatus("error");
        setError(
          "This seat was taken over by another tab. Only one tab can join at a time.",
        );
      }
    };

    const syncClock = (target: SignalSocket) => {
      const t0 = Date.now();
      target.emit("time:sync", { t0 }, (result) => {
        if (disposed) return;
        const t2 = Date.now();
        const roundTrip = Math.max(0, t2 - result.t0);
        const offset = Math.round(
          result.serverTime - (result.t0 + roundTrip / 2),
        );
        offsetRef.current = offset;
        setRoundTripMs(Math.round(roundTrip));
        setServerOffsetMs(offset);
      });
    };

    const captureShot = async (shot: number) => {
      const current = session;
      if (disposed || !current) return;
      const self = selfIdRef.current;
      if (!self) return;

      const capturedAt = serverNow();
      const targetAt = current.startAt + shot * current.intervalMs;
      const videoTrack = local?.getVideoTracks()[0];
      const cameraLive = Boolean(
        videoTrack && videoTrack.readyState === "live" && videoTrack.enabled,
      );

      let frame: CapturedFrame | null = null;
      if (cameraLive && captureVideo) {
        try {
          frame = await captureVideoFrame(
            captureVideo,
            {
              ...DEFAULT_LOOK,
              filter: localFilterRef.current,
            },
            zoomRef.current,
          );
        } catch {
          frame = null;
        }
      }

      if (!frame) {
        console.info("[snapbooth] capture missed", {
          shot,
          participantId: self,
          targetAt,
          capturedAt: Math.round(capturedAt),
          driftMs: Math.round(capturedAt - targetAt),
          reason: cameraLive ? "frame-not-ready" : "camera-off",
        });
        setCapture((previous) =>
          previous.phase === "idle"
            ? previous
            : { ...previous, missingSelf: true },
        );
        return;
      }

      const stored: StoredFrame = {
        participantId: self,
        shot,
        capturedAt: Math.round(capturedAt),
        width: frame.width,
        height: frame.height,
        bytes: frame.bytes,
      };
      storeFrame(stored);
      sendFrameToSession(stored);
      if (useBoothStore.getState().soundEnabled) playShutter();
      if (typeof navigator !== "undefined" && navigator.vibrate) {
        navigator.vibrate(20);
      }
      const thumb = bytesToDataUrl(frame.bytes);
      setCapture((previous) =>
        previous.phase === "countdown"
          ? {
              ...previous,
              shotIndex: shot + 1,
              thumbs: [...previous.thumbs, thumb].slice(-previous.shotCount),
            }
          : previous,
      );
      track("shot_taken", {
        shot: shot + 1,
        total: current.shots,
        layout: "together",
      });
      console.info("[snapbooth] capture timing", {
        shot,
        participantId: self,
        targetAt,
        capturedAt: stored.capturedAt,
        driftMs: stored.capturedAt - targetAt,
      });
      setCapture((previous) =>
        previous.phase === "countdown"
          ? { ...previous, shotIndex: shot + 1 }
          : previous,
      );
    };

    const requestMissingFrames = () => {
      const current = session;
      if (!current) return;
      const self = selfIdRef.current;

      for (const participant of current.participants) {
        if (participant.id === self) continue;
        for (let shot = 0; shot < current.shots; shot += 1) {
          if (frames.has(frameKey(shot, participant.id))) continue;
          const key = `${participant.id}:${shot}`;
          if (current.retried.has(key)) continue;
          current.retried.add(key);
          sendControl(participant.id, { kind: "frame:retry", shot });
        }
      }
    };

    const composeSession = async (current: CaptureSession) => {
      if (disposed || session !== current) return;
      clearTimers(current);
      setCapture((previous) => ({
        ...previous,
        phase: "composing",
        countdown: null,
      }));

      const collected: TogetherFrame[] = [];
      const timesByShot = new Map<number, number[]>();
      let failures = 0;

      for (const participant of current.participants) {
        for (let shot = 0; shot < current.shots; shot += 1) {
          const stored = frames.get(frameKey(shot, participant.id));
          if (!stored) {
            failures += 1;
            continue;
          }
          collected.push({
            participantId: stored.participantId,
            shot,
            capturedAt: stored.capturedAt,
            bytes: stored.bytes,
          });
          const times = timesByShot.get(shot) ?? [];
          times.push(stored.capturedAt);
          timesByShot.set(shot, times);
        }
      }

      let maxSkew = 0;
      for (let shot = 0; shot < current.shots; shot += 1) {
        const times = timesByShot.get(shot) ?? [];
        const skew =
          times.length > 1 ? Math.max(...times) - Math.min(...times) : 0;
        maxSkew = Math.max(maxSkew, skew);
        console.info("[snapbooth] capture skew", {
          shot,
          samples: times.length,
          skewMs: Math.round(skew),
        });
      }
      console.info("[snapbooth] capture timing total", {
        participants: current.participants.length,
        shots: current.shots,
        maxSkewMs: Math.round(maxSkew),
        missingFrames: failures,
      });

      try {
        // Decoded frame bitmaps are large and keyed by unique data URLs, so
        // clear them after every round instead of letting retakes pile up.
        const canvas = await renderTogetherStrip(
          {
            frameId: current.settings.frameId,
            composition: current.settings.composition,
            shotsCount: current.shots,
            participants: current.participants,
            frames: collected,
          },
          1,
        ).finally(clearFrameImageCache);
        const url = await canvasToUrl(canvas);
        if (disposed || session !== current) return;
        setCapture((previous) => ({
          ...previous,
          phase: "complete",
          countdown: null,
          stripUrl: url,
          skewMs: Math.round(maxSkew),
          failures,
        }));
      } catch (caught) {
        if (disposed || session !== current) return;
        setCapture((previous) => ({
          ...previous,
          phase: "complete",
          countdown: null,
          skewMs: Math.round(maxSkew),
          failures,
          error:
            caught instanceof Error
              ? caught.message
              : "Could not compose the strip.",
        }));
      }
    };

    const runExport = async (format: TogetherExportFormat) => {
      const current = session;
      if (!current) throw new Error("The strip is not ready yet.");

      const collected: TogetherFrame[] = [];
      for (const participant of current.participants) {
        for (let shot = 0; shot < current.shots; shot += 1) {
          const stored = frames.get(frameKey(shot, participant.id));
          if (!stored) continue;
          collected.push({
            participantId: stored.participantId,
            shot: stored.shot,
            capturedAt: stored.capturedAt,
            bytes: stored.bytes,
          });
        }
      }

      const config = {
        frameId: current.settings.frameId,
        composition: current.settings.composition,
        shotsCount: current.shots,
        participants: current.participants,
        frames: collected,
      };
      const renderConfig = { frameId: current.settings.frameId };
      const filename = `snapbooth-together-${code}`;

      try {
        const cells = await buildTogetherCells(config, 2);
        if (format === "png") {
          await downloadPng(renderConfig, cells, filename);
        } else if (format === "jpg") {
          await downloadJpg(renderConfig, cells, filename);
        } else if (format === "print") {
          await downloadPrintSheet(
            renderConfig,
            cells,
            `${filename}-print-sheet`,
          );
        } else {
          await shareFile(renderConfig, cells, {
            filename,
            title: "SnapBooth strip",
            text: "Our SnapBooth strip",
          });
        }
        track("strip_downloaded", {
          format,
          layout: current.settings.layoutId,
        });
      } finally {
        clearFrameImageCache();
      }
    };
    exportStripRef.current = runExport;

    const beginCapture = (event: CaptureStartedEvent) => {
      if (disposed) return;
      if (session) clearTimers(session);
      session = null;
      frames.clear();
      localFrames.clear();
      incoming.clear();

      const self = selfIdRef.current;
      const included = Boolean(
        self &&
          event.participants.some((participant) => participant.id === self),
      );
      const lastAt =
        event.startAt + Math.max(0, event.shots - 1) * event.intervalMs;
      let lastTick: number | null = null;
      const next: CaptureSession = {
        startAt: event.startAt,
        shots: event.shots,
        intervalMs: event.intervalMs,
        participants: event.participants,
        settings: event.settings,
        included,
        lastAt,
        timers: [],
        countdownTimer: null,
        retried: new Set(),
      };
      session = next;
      setSettings(event.settings);
      setSuggestions({});

      setCapture({
        phase: included ? "countdown" : "waiting",
        shotCount: event.shots,
        shotIndex: 0,
        countdown: null,
        included,
        stripUrl: null,
        skewMs: null,
        failures: 0,
        missingSelf: false,
        error: null,
        thumbs: [],
      });

      if (included) {
        track("booth_started", {
          layout: event.settings.layoutId,
          shots: event.shots,
          participants: event.participants.length,
          composition: event.settings.composition,
        });
      }

      if (!included) {
        console.info("[snapbooth] capture started before this guest joined", {
          self,
          participants: event.participants.length,
        });
        return;
      }

      const delayFor = (at: number) => Math.max(0, at - serverNow());

      for (let shot = 0; shot < event.shots; shot += 1) {
        const at = event.startAt + shot * event.intervalMs;
        next.timers.push(
          window.setTimeout(() => {
            void captureShot(shot);
          }, delayFor(at)),
        );
      }

      const updateCountdown = () => {
        if (session !== next || disposed) return;
        const now = serverNow();        let nextAt: number | null = null;
        let upcoming = next.shots;
        for (let shot = 0; shot < next.shots; shot += 1) {
          const at = next.startAt + shot * next.intervalMs;
          if (at > now) {
            nextAt = at;
            upcoming = shot;
            break;
          }
        }

        if (nextAt === null) {
          setCapture((previous) =>
            previous.countdown === null && previous.shotIndex === next.shots
              ? previous
              : { ...previous, countdown: null, shotIndex: next.shots },
          );
          return;
        }

        const countdown = Math.max(1, Math.ceil((nextAt - now) / 1000));
        if (countdown !== lastTick) {
          lastTick = countdown;
          if (typeof navigator !== "undefined" && navigator.vibrate) {
            navigator.vibrate(10);
          }
        }
        setCapture((previous) =>
          previous.countdown === countdown && previous.shotIndex === upcoming
            ? previous
            : { ...previous, countdown, shotIndex: upcoming },
        );
      };
      updateCountdown();
      next.countdownTimer = window.setInterval(updateCountdown, 100);

      next.timers.push(
        window.setTimeout(() => {
          if (session === next) requestMissingFrames();
        }, delayFor(lastAt + CAPTURE_SETTLE_MS)),
      );
      next.timers.push(
        window.setTimeout(() => {
          if (session === next) void composeSession(next);
        }, delayFor(lastAt + CAPTURE_SETTLE_MS + CAPTURE_RETRY_MS)),
      );
    };

    const joinRoom = (target: SignalSocket) => {
      setStatus("joining");
      target.emit(
        "room:join",
        { code, clientId: getClientId() },
        async (result) => {
          if (disposed || replaced) return;
          if (!result.ok) {
            if (typeof result.capacity === "number") {
              setCapacity(result.capacity);
            }
            if (result.reason === "full") {
              setStatus("full");
            } else if (result.reason === "not-found") {
              setStatus("not-found");
            } else {
              setStatus("error");
              setError("That room code is not valid.");
            }
            target.disconnect();
            return;
          }

          joined = true;
          selfIdRef.current = result.selfId;
          setSelfId(result.selfId);
          readyRef.current = result.participant.ready;
          setReady(result.participant.ready);
          applySnapshot(result.room);

          // Seed the clock offset before the first capture; `syncClock` refines
          // it once the peer connections are up.
          const initialOffset = result.room.serverTime - Date.now();
          offsetRef.current = initialOffset;
          setServerOffsetMs(initialOffset);

          // A late joiner gets the in-progress capture in the join ack, so the
          // UI can explain why this round does not include them.
          if (result.capture) beginCapture(result.capture);

          setStatus("opening-camera");
          await ensureCamera();
          if (disposed) return;

          iceServers = await icePromise;
          if (disposed) return;
          for (const participant of result.room.participants) {
            if (participant.id !== result.selfId) {
              void connectTo(participant.id);
            }
          }

          setStatus("joined");
          syncClock(target);
          if (syncTimer === null) {
            syncTimer = window.setInterval(() => syncClock(target), 30_000);
          }
        },
      );
    };

    void (async () => {
      icePromise = fetchIceServers();
      icePromise.then((servers) => {
        if (!disposed) iceServers = servers;
      });

      const target = createSignalSocket();
      socket = target;
      socketRef.current = target;

      target.on("connect", () => {
        if (disposed || replaced) return;
        if (joined) {
          // The old signaling session is gone; rebuild every peer connection.
          closeAllPeers();
          setRemoteStreams({});
          resetCapture();
        }
        joinRoom(target);
      });

      target.on("disconnect", () => {
        if (disposed || replaced || !joined) return;
        setStatus("reconnecting");
      });

      target.on("connect_error", () => {
        if (disposed || replaced) return;
        if (joined) {
          setStatus("reconnecting");
        } else {
          setStatus("error");
          setError(
            "Could not reach the signaling service. Check NEXT_PUBLIC_SIGNAL_URL and try again.",
          );
        }
      });

      target.on("session:replaced", () => {
        if (disposed) return;
        replaced = true;
        closeAllPeers();
        setRemoteStreams({});
        resetCapture();
        if (local) {
          for (const track of local.getTracks()) track.stop();
          local = null;
        }
        setLocalStream(null);
        setStatus("error");
        setError(
          "This room is open in another tab. Only one tab can hold a seat — this one has stepped out.",
        );
        target.disconnect();
      });

      target.on("peer:joined", ({ participant }) => {
        if (disposed) return;
        setParticipants((current) =>
          current.some((entry) => entry.id === participant.id)
            ? current.map((entry) =>
                entry.id === participant.id ? participant : entry,
              )
            : [...current, participant],
        );
      });

      target.on("peer:left", ({ id }) => {
        if (disposed) return;
        closePeer(id);
        setParticipants((current) =>
          current.filter((entry) => entry.id !== id),
        );
      });

      target.on("peer:ready", ({ id, ready: nextReady }) => {
        if (disposed) return;
        setParticipants((current) =>
          current.map((entry) =>
            entry.id === id ? { ...entry, ready: nextReady } : entry,
          ),
        );
      });

      target.on("room:state", (snapshot) => {
        if (disposed) return;
        const before = settingsRef.current;
        applySnapshot(snapshot);
        // Style changes after a strip is composed re-render it from the frames
        // already captured, so the result matches the selected frame.
        if (
          phaseRef.current === "complete" &&
          session &&
          (before.frameId !== snapshot.settings.frameId ||
            before.composition !== snapshot.settings.composition)
        ) {
          session.settings = snapshot.settings;
          void composeSession(session);
        }
      });

      target.on("settings:suggestion", (suggestion: FrameSuggestion) => {
        if (disposed) return;
        setSuggestions((current) => ({
          ...current,
          [suggestion.participantId]: suggestion.frameId,
        }));
      });

      target.on("signal", ({ from, data }) => {
        void handleSignal(from, data);
      });

      target.on("capture:started", (event) => {
        if (disposed) return;
        beginCapture(event);
      });

      target.connect();
    })();

    return () => {
      disposed = true;
      if (syncTimer !== null) window.clearInterval(syncTimer);
      if (session) clearTimers(session);
      session = null;
      const target = socket;
      if (target) {
        if (target.connected) target.emit("room:leave");
        target.removeAllListeners();
        target.disconnect();
      }
      socketRef.current = null;
      exportStripRef.current = null;
      for (const peer of peers.values()) {
        peer.onicecandidate = null;
        peer.ontrack = null;
        peer.close();
      }
      peers.clear();
      pending.clear();
      for (const channel of channels.values()) {
        channel.onmessage = null;
        channel.onopen = null;
        channel.onclose = null;
        channel.close();
      }
      channels.clear();
      outQueues.clear();
      incoming.clear();
      frames.clear();
      localFrames.clear();
      if (captureVideo) {
        captureVideo.pause();
        captureVideo.srcObject = null;
        captureVideo.remove();
        captureVideo = null;
      }
      if (local) {
        for (const track of local.getTracks()) track.stop();
      }
    };
  }, [code, attempt]);

  return {
    status,
    error,
    selfId,
    hostId,
    capacity,
    participants,
    settings,
    settingsError,
    suggestions,
    localFilter,
    zoom,
    settingsLocked:
      capture.phase === "countdown" || capture.phase === "composing",
    localStream,
    remoteStreams,
    ready,
    serverOffsetMs,
    roundTripMs,
    capture,
    toggleReady,
    retryCamera,
    startCapture,
    retakeCapture: startCapture,
    updateSettings,
    suggestFrame,
    setLocalFilter,
    setZoom,
    exportStrip,
  };
}
