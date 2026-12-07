import type { BrowserId, CameraError, CameraErrorKind } from "@/lib/camera/types";

/** Best-effort browser sniff — only used to pick which instructions to show. */
export function detectBrowser(): BrowserId {
  if (typeof navigator === "undefined") return "other";
  const ua = navigator.userAgent;

  const isIOS =
    /iPad|iPhone|iPod/.test(ua) ||
    // iPadOS 13+ reports a Mac UA, but exposes touch points.
    (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
  if (isIOS) return "ios";

  if (/android/i.test(ua)) return "android";
  if (/Edg\//.test(ua)) return "edge";
  if (/Firefox|FxiOS/.test(ua)) return "firefox";
  if (/CriOS|Chrome/.test(ua)) return "chrome";
  if (/Safari/.test(ua)) return "safari";
  return "other";
}

export function isCameraSupported(): boolean {
  return (
    typeof navigator !== "undefined" &&
    typeof navigator.mediaDevices !== "undefined" &&
    typeof navigator.mediaDevices.getUserMedia === "function"
  );
}

/** Camera APIs only exist in a secure context (https or localhost). */
export function isSecureContext(): boolean {
  if (typeof window === "undefined") return false;
  return window.isSecureContext;
}

const PERMISSION_STEPS: Record<BrowserId, string[]> = {
  ios: [
    "Open the Settings app, then scroll to Safari (or the browser you are using).",
    "Tap Camera and choose Allow.",
    "Come back here and tap Try again. You may need to reload the page.",
  ],
  android: [
    "Tap the lock or tune icon at the left of the address bar.",
    "Open Permissions, then set Camera to Allow.",
    "Reload this page and tap Try again.",
  ],
  chrome: [
    "Click the camera or lock icon at the left of the address bar.",
    "Set Camera to Allow for this site.",
    "Reload the page, then tap Try again.",
  ],
  firefox: [
    "Click the camera icon in the address bar.",
    "Choose Allow camera access for this site.",
    "Reload the page, then tap Try again.",
  ],
  safari: [
    "Open Safari settings for this site from the address bar menu.",
    "Set Camera to Allow.",
    "Reload the page, then tap Try again.",
  ],
  edge: [
    "Click the lock icon at the left of the address bar.",
    "Under Permissions for this site, set Camera to Allow.",
    "Reload the page, then tap Try again.",
  ],
  other: [
    "Open this site's permissions in your browser settings.",
    "Set Camera to Allow.",
    "Reload the page, then tap Try again.",
  ],
};

const NOT_FOUND_STEPS: Record<BrowserId, string[]> = {
  ios: [
    "Make sure no other app is using the camera — iOS allows only one at a time.",
    "Close other camera apps (FaceTime, Instagram, the Camera app).",
    "Tap Try again.",
  ],
  android: [
    "Close any app that may be holding the camera.",
    "Check that this browser has camera access in Android Settings › Apps.",
    "Tap Try again.",
  ],
  chrome: [
    "Close other tabs or apps that may be using the camera.",
    "Check that a camera is connected and not disabled by a hardware switch.",
    "Tap Try again.",
  ],
  firefox: ["Close other apps using the camera, then tap Try again."],
  safari: ["Close other apps using the camera, then tap Try again."],
  edge: ["Close other apps using the camera, then tap Try again."],
  other: ["Close other apps using the camera, then tap Try again."],
};

const BUSY_STEPS: Record<BrowserId, string[]> = {
  ios: [
    "Another app is holding the camera. Leave it and come back.",
    "Tap Try again — the camera is usually released within a second.",
  ],
  android: [
    "Another app is holding the camera. Close it.",
    "Tap Try again.",
  ],
  chrome: [
    "Another tab or app is using the camera.",
    "Close it, then tap Try again.",
  ],
  firefox: ["Another app is using the camera. Close it, then tap Try again."],
  safari: ["Another app is using the camera. Close it, then tap Try again."],
  edge: ["Another tab or app is using the camera. Close it, then tap Try again."],
  other: ["Another app is using the camera. Close it, then tap Try again."],
};

const INSECURE_STEPS: string[] = [
  "Open this page over HTTPS (look for the padlock in the address bar).",
  "If you are testing locally, use http://localhost instead of a LAN IP.",
  "Reload once the page is served securely.",
];

/** Turn a getUserMedia failure into something a visitor can act on. */
export function describeCameraError(
  error: unknown,
  browser: BrowserId = detectBrowser(),
): CameraError {
  const kind = classify(error);

  switch (kind) {
    case "unsupported":
      return {
        kind,
        title: "This browser can’t reach a camera",
        body: "SnapBooth records in the browser, and this one doesn’t expose a camera to web pages.",
        steps: [
          "Update your browser to the latest version.",
          "Or open SnapBooth in Safari, Chrome, or Edge.",
          browser === "ios"
            ? "On iPhone, make sure you’re on iOS 14.3 or newer."
            : "On Android, use Chrome 80 or newer.",
        ],
      };
    case "insecure":
      return {
        kind,
        title: "The camera needs a secure page",
        body: "Browsers only share a camera with pages served over HTTPS.",
        steps: INSECURE_STEPS,
      };
    case "denied":
      return {
        kind,
        title: "Camera access is blocked",
        body: "Your browser is blocking the camera for this site. You can allow it in settings, then try again.",
        steps: PERMISSION_STEPS[browser],
      };
    case "not-found":
      return {
        kind,
        title: "No camera available",
        body: "We couldn’t find a camera to record with — it may be in use by another app.",
        steps: NOT_FOUND_STEPS[browser],
      };
    case "busy":
      return {
        kind,
        title: "The camera is busy",
        body: "Another app or tab is using the camera right now.",
        steps: BUSY_STEPS[browser],
      };
    default:
      return {
        kind: "unknown",
        title: "Something stopped the camera",
        body: "The camera didn’t start. It’s usually a temporary hiccup.",
        steps: [
          "Tap Try again.",
          "If it keeps failing, reload the page.",
          ...PERMISSION_STEPS[browser].slice(-1),
        ],
      };
  }
}

function classify(error: unknown): CameraErrorKind {
  if (!isSecureContext()) return "insecure";
  if (!isCameraSupported()) return "unsupported";

  const name =
    error && typeof error === "object" && "name" in error
      ? String((error as { name: unknown }).name)
      : "";

  switch (name) {
    case "NotAllowedError":
    case "PermissionDeniedError":
    case "SecurityError":
      return "denied";
    case "NotFoundError":
    case "DevicesNotFoundError":
    case "OverconstrainedError":
    case "ConstraintNotSatisfiedError":
      return "not-found";
    case "NotReadableError":
    case "TrackStartError":
    case "AbortError":
      return "busy";
    default:
      return "unknown";
  }
}
