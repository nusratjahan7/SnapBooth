"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { listCameras, openCamera, stopStream } from "@/lib/camera/device";
import { describeCameraError } from "@/lib/camera/errors";
import {
  NO_ORIENTATION,
  resolveCameraOrientation,
  type CameraOrientation,
} from "@/lib/camera/orientation";
import type { CameraDevice, CameraError } from "@/lib/camera/types";

export type CameraStatus = "idle" | "requesting" | "ready" | "error";

type UseCamera = {
  status: CameraStatus;
  error: CameraError | null;
  devices: CameraDevice[];
  deviceId: string | null;
  /** Shared preview/capture orientation decision for the active stream. */
  orientation: CameraOrientation;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  /** Request the stream (or re-request after an error). */
  start: (deviceId?: string | null) => Promise<void>;
  /** Switch to another camera without tearing down the hook. */
  selectDevice: (deviceId: string) => Promise<void>;
};

/**
 * Owns the MediaStream for one capture step.
 *
 * - Requests a 1280×960, front-facing stream and attaches it to `videoRef`.
 * - Re-enumerates cameras once permission is granted (labels appear only then).
 * - Stops every track on unmount and whenever the stream is replaced.
 */
export function useCamera(): UseCamera {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  // Guards against a stale getUserMedia resolving after unmount.
  const mountedRef = useRef(true);

  const [status, setStatus] = useState<CameraStatus>("idle");
  const [error, setError] = useState<CameraError | null>(null);
  const [devices, setDevices] = useState<CameraDevice[]>([]);
  const [deviceId, setDeviceId] = useState<string | null>(null);
  const [orientation, setOrientation] =
    useState<CameraOrientation>(NO_ORIENTATION);
  // Tracks `deviceId` in a ref so `start` can default to the current camera
  // without being recreated (and re-requesting on every render) when it changes.
  const deviceIdRef = useRef<string | null>(null);
  // Only the most recent start() may own the camera. Without this, React
  // Strict Mode's double-invoked mount effect opens two streams and the older
  // request stops the newer one, leaving a dead, 2×2 video element.
  const requestRef = useRef(0);

  const attach = useCallback(async (stream: MediaStream, video: HTMLVideoElement) => {
    video.srcObject = stream;
    // Safari needs an explicit play() after srcObject is set.
    try {
      await video.play();
    } catch {
      // Autoplay can be rejected before a gesture; the muted attribute
      // usually prevents this, so ignore and let the next interaction retry.
    }
  }, []);

  const start = useCallback(
    async (nextDeviceId?: string | null) => {
      const request = requestRef.current + 1;
      requestRef.current = request;
      const isCurrent = () => requestRef.current === request;

      const target = nextDeviceId ?? deviceIdRef.current ?? null;
      setStatus("requesting");
      setError(null);

      try {
        const stream = await openCamera(target);

        // Unmounted, or superseded by a newer request — discard quietly.
        if (!mountedRef.current || !isCurrent()) {
          stopStream(stream);
          return;
        }

        // Replace any previous stream so only one set of tracks is live.
        stopStream(streamRef.current);
        streamRef.current = stream;

        const track = stream.getVideoTracks()[0];
        const settings = track?.getSettings() ?? {};
        const active = settings.deviceId ?? target ?? null;
        const nextOrientation = resolveCameraOrientation(
          settings,
          track?.label ?? "",
        );
        deviceIdRef.current = active;
        setDeviceId(active);
        setOrientation(nextOrientation);
        setStatus("ready");

        if (process.env.NODE_ENV !== "production") {
          console.info("[snapbooth] camera orientation", {
            facingMode: nextOrientation.facingMode,
            deviceId: nextOrientation.deviceId ?? active,
            flip: nextOrientation.flip,
            userAgent:
              typeof navigator !== "undefined" ? navigator.userAgent : "",
          });
        }

        // Labels are populated once permission is granted, so list now.
        try {
          setDevices(await listCameras());
        } catch {
          setDevices([]);
        }
      } catch (err) {
        if (!mountedRef.current || !isCurrent()) return;
        setStatus("error");
        setError(describeCameraError(err));
      }
    },
    [],
  );

  // Attach the live stream to whichever <video> is currently on screen.
  //
  // This has to live in an effect rather than inside `start`: after an error the
  // preview element is unmounted, so it only exists once React has re-rendered
  // with `status` set back to `ready`.
  useEffect(() => {
    const video = videoRef.current;
    const stream = streamRef.current;
    if (video && stream) void attach(stream, video);
  }, [status, attach]);

  const selectDevice = useCallback(
    async (nextId: string) => {
      // Keep the chosen id so a failed switch can retry the same camera.
      setDeviceId(nextId);
      await start(nextId);
    },
    [start],
  );

  // Release the camera when the step unmounts (or the page navigates away).
  useEffect(() => {
    mountedRef.current = true;
    // Captured here rather than read in cleanup: by the time the cleanup runs
    // this ref may already point elsewhere.
    const video = videoRef.current;
    return () => {
      mountedRef.current = false;
      stopStream(streamRef.current);
      streamRef.current = null;
      if (video) video.srcObject = null;
    };
  }, []);

  // Some browsers hot-plug cameras; keep the switcher current.
  useEffect(() => {
    const media = navigator.mediaDevices;
    if (!media?.addEventListener) return;
    const onChange = () => {
      void listCameras()
        .then(setDevices)
        .catch(() => setDevices([]));
    };
    media.addEventListener("devicechange", onChange);
    return () => media.removeEventListener("devicechange", onChange);
  }, []);

  return {
    status,
    error,
    devices,
    deviceId,
    orientation,
    videoRef,
    start,
    selectDevice,
  };
}
