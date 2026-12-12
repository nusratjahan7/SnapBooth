export type BrowserId =
  | "ios"
  | "android"
  | "chrome"
  | "firefox"
  | "safari"
  | "edge"
  | "other";

export type CameraErrorKind =
  | "insecure"
  | "unsupported"
  | "denied"
  | "not-found"
  | "busy"
  | "unknown";

export type CameraError = {
  kind: CameraErrorKind;
  /** Short headline for the recovery card. */
  title: string;
  /** One sentence explaining what happened. */
  body: string;
  /** Numbered recovery steps, tailored to the visitor's browser. */
  steps: string[];
};

export type CameraDevice = {
  id: string;
  label: string;
};

/** Self-timer length, in seconds. */
export type TimerSeconds = 3 | 5 | 10;

export type CapturedShot = {
  /** 4:3 cover-cropped frame, exactly as the camera delivers it. */
  canvas: HTMLCanvasElement;
  /** JPEG data URL of the same frame, for thumbnails and later compositing. */
  url: string;
};
