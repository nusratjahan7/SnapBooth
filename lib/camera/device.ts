import type { CameraDevice } from "@/lib/camera/types";

const IDEAL_WIDTH = 1280;
const IDEAL_HEIGHT = 960;

/** MediaStream constraints tuned for a crisp 4:3 capture. */
export function videoConstraints(deviceId?: string | null): MediaStreamConstraints {
  return {
    audio: false,
    video: {
      // `ideal` rather than exact: a laptop or phone that can't do 1280×960
      // should still hand us the closest mode it has.
      width: { ideal: IDEAL_WIDTH },
      height: { ideal: IDEAL_HEIGHT },
      // `user` is the front camera on phones. `ideal` keeps desktops working.
      facingMode: { ideal: "user" },
      ...(deviceId ? { deviceId: { exact: deviceId } } : {}),
    },
  };
}

const FRONT_LABEL = /front|user|facetime|内建|built-?in/i;
const BACK_LABEL = /back|rear|environment/i;

function prettyLabel(label: string, index: number): string {
  const trimmed = label.trim();
  if (!trimmed) return `Camera ${index + 1}`;
  // Chrome exposes long ids in labels like "FaceTime HD Camera (05ac:8514)".
  return trimmed.replace(/\s*\([0-9a-f]{4}:[0-9a-f]{4}\)\s*$/i, "");
}

/**
 * List the cameras this browser can see, front-facing ones first.
 *
 * Labels are only populated after the user has granted permission once, so a
 * pre-permission list is still useful but falls back to generic names.
 */
export async function listCameras(): Promise<CameraDevice[]> {
  const devices = await navigator.mediaDevices.enumerateDevices();
  const cameras = devices
    .filter((device) => device.kind === "videoinput")
    .map((device, index) => ({
      id: device.deviceId,
      label: prettyLabel(device.label, index),
    }));

  const rank = (label: string) => {
    if (FRONT_LABEL.test(label)) return 0;
    if (BACK_LABEL.test(label)) return 2;
    return 1;
  };

  return cameras.sort((a, b) => rank(a.label) - rank(b.label));
}

/** Streams this page opened and hasn't stopped yet. */
const liveStreams = new Set<MediaStream>();

/** Open the camera, optionally pinned to a specific device. */
export async function openCamera(
  deviceId?: string | null,
): Promise<MediaStream> {
  const stream = await navigator.mediaDevices.getUserMedia(
    videoConstraints(deviceId),
  );
  liveStreams.add(stream);
  return stream;
}

export function stopStream(stream: MediaStream | null | undefined) {
  if (!stream) return;
  liveStreams.delete(stream);
  for (const track of stream.getTracks()) track.stop();
}

/** Release every stream, e.g. when starting a completely new booth. */
export function stopAllCameras() {
  for (const stream of [...liveStreams]) stopStream(stream);
}
