"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { describeCameraError } from "@/lib/camera/errors";
import { getClientId } from "./client-id.ts";
import {
  FALLBACK_ICE_SERVERS,
  fetchIceServers,
} from "./ice.ts";
import type {
  IceServerConfig,
  RoomParticipant,
  RoomSnapshot,
  SignalData,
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

export type TogetherRoom = {
  status: RoomStatus;
  error: string | null;
  selfId: string | null;
  hostId: string | null;
  capacity: number;
  participants: RoomParticipant[];
  localStream: MediaStream | null;
  remoteStreams: Record<string, MediaStream>;
  ready: boolean;
  /** Server clock minus local clock, in ms. */
  serverOffsetMs: number;
  /** Last time-sync round trip, in ms. */
  roundTripMs: number;
  toggleReady: () => void;
  retryCamera: () => void;
};

const CAMERA_CONSTRAINTS: MediaStreamConstraints = {
  audio: false,
  video: {
    width: { ideal: 1280 },
    height: { ideal: 960 },
    facingMode: { ideal: "user" },
  },
};

/**
 * One Duo/Squad room, from camera to mesh.
 *
 * Every guest sends its camera directly to every other guest; the Socket.IO
 * service only exchanges offers, answers, ICE candidates and clock sync. The
 * guest who joins last initiates the offers, so there is no offer glare.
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
  const [attempt, setAttempt] = useState(0);

  const socketRef = useRef<SignalSocket | null>(null);
  const readyRef = useRef(false);
  const selfIdRef = useRef<string | null>(null);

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
    const peers = new Map<string, RTCPeerConnection>();
    const pending = new Map<string, RTCIceCandidateInit[]>();

    readyRef.current = false;
    selfIdRef.current = null;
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

    const closePeer = (peerId: string) => {
      const peer = peers.get(peerId);
      if (peer) {
        peer.onicecandidate = null;
        peer.ontrack = null;
        peer.close();
      }
      peers.delete(peerId);
      pending.delete(peerId);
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

    const createPeer = (peerId: string): RTCPeerConnection => {
      const existing = peers.get(peerId);
      if (existing) closePeer(peerId);

      const peer = new RTCPeerConnection({ iceServers });
      peers.set(peerId, peer);

      if (local) {
        for (const track of local.getTracks()) peer.addTrack(track, local);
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

      return peer;
    };

    const ensureCamera = async (): Promise<MediaStream | null> => {
      if (local) return local;
      if (acquiring) return acquiring;

      setStatus("opening-camera");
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
          setLocalStream(stream);
          return stream;
        } catch (caught) {
          if (!disposed) {
            setError(describeCameraError(caught).body);
            setStatus("error");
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
      const peer = createPeer(peerId);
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
            // the offerer would receive an answer with no video track.
            if (!local && !(await ensureCamera())) return;
            if (disposed) return;
            iceServers = await icePromise;
            if (disposed) return;

            const peer = peers.get(from) ?? createPeer(from);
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

      const present = new Set(snapshot.participants.map((entry) => entry.id));
      for (const peerId of [...peers.keys()]) {
        if (!present.has(peerId)) closePeer(peerId);
      }
      const socketId = socket?.id;
      if (joined && socketId && !present.has(socketId)) {
        // The server replaced this socket (for example, a duplicated tab).
        // Stop pretending to be in the room rather than showing a stale roster.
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
        setRoundTripMs(Math.round(roundTrip));
        setServerOffsetMs(
          Math.round(result.serverTime - (result.t0 + roundTrip / 2)),
        );
      });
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

          const stream = await ensureCamera();
          if (disposed || !stream) return;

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
        applySnapshot(snapshot);
      });

      target.on("signal", ({ from, data }) => {
        void handleSignal(from, data);
      });

      target.connect();
    })();

    return () => {
      disposed = true;
      if (syncTimer !== null) window.clearInterval(syncTimer);
      const target = socket;
      if (target) {
        if (target.connected) target.emit("room:leave");
        target.removeAllListeners();
        target.disconnect();
      }
      socketRef.current = null;
      for (const peer of peers.values()) {
        peer.onicecandidate = null;
        peer.ontrack = null;
        peer.close();
      }
      peers.clear();
      pending.clear();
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
    localStream,
    remoteStreams,
    ready,
    serverOffsetMs,
    roundTripMs,
    toggleReady,
    retryCamera,
  };
}
