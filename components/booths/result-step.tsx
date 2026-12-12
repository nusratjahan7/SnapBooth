"use client";

import {
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import {
  Calendar,
  ClipboardCopy,
  Download,
  Loader2,
  Printer,
  RotateCcw,
  RotateCw,
  Share2,
  Trash2,
  Undo2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { releaseShots } from "@/lib/camera/shots";
import { stopAllCameras } from "@/lib/camera/device";
import {
  copyToClipboard,
  downloadJpg,
  downloadPng,
  downloadPrintSheet,
  PRINT_SHEET,
  shareFile,
} from "@/lib/export";
import { FrameLoadError } from "@/lib/strip/frame-image";
import {
  canvasToUrl,
  clampCaption,
  countGraphemes,
  MAX_CAPTION_CHARS,
  renderStrip,
  stripMetrics,
} from "@/lib/strip/render";
import { useBoothStore } from "@/lib/strip/booth-store";
import { getFrame } from "@/lib/strip/frames";
import {
  clampStickerSize,
  createSticker,
  getSticker,
  STICKERS,
  type Sticker,
} from "@/lib/strip/stickers";
import { cn } from "@/lib/utils";

/** Renders are synchronous, so let the caption input settle before drawing. */
const PREVIEW_DEBOUNCE_MS = 160;

type ExportAction = "png" | "jpg" | "share" | "copy" | "print";

type Toast = {
  kind: "success" | "error" | "info";
  message: string;
};

type GestureMode = "move" | "resize" | "rotate";

type StickerGesture = {
  mode: GestureMode;
  id: string;
  rect: DOMRect;
  startX: number;
  startY: number;
  /** Local half-width under the pointer when a resize starts. */
  startHalfWidth: number;
  sticker: Sticker;
  moved: boolean;
};

const clamp01 = (value: number) => Math.min(1, Math.max(0, value));
const normalizeDegrees = (degrees: number) =>
  ((degrees % 360) + 360) % 360;

export function ResultStep() {
  const frameId = useBoothStore((s) => s.frame);
  const shots = useBoothStore((s) => s.shots);
  const look = useBoothStore((s) => s.look);
  const caption = useBoothStore((s) => s.caption);
  const showDate = useBoothStore((s) => s.showDate);
  const setCaption = useBoothStore((s) => s.setCaption);
  const setShowDate = useBoothStore((s) => s.setShowDate);
  const stickers = useBoothStore((s) => s.stickers);
  const stickerHistory = useBoothStore((s) => s.stickerHistory);
  const addSticker = useBoothStore((s) => s.addSticker);
  const updateSticker = useBoothStore((s) => s.updateSticker);
  const removeSticker = useBoothStore((s) => s.removeSticker);
  const snapshotStickers = useBoothStore((s) => s.snapshotStickers);
  const undoStickers = useBoothStore((s) => s.undoStickers);
  const reset = useBoothStore((s) => s.reset);

  const frame = getFrame(frameId);
  const capturedAt = useRef(new Date());
  const requestRef = useRef(0);
  const overlayRef = useRef<HTMLDivElement | null>(null);
  const gestureRef = useRef<StickerGesture | null>(null);

  const [preview, setPreview] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [frameError, setFrameError] = useState<string | null>(null);
  const [busy, setBusy] = useState<ExportAction | null>(null);
  const [toast, setToast] = useState<Toast | null>(null);
  const [selectedSticker, setSelectedSticker] = useState<string | null>(null);

  // Invalidate the previous preview URL whenever it is replaced or unmounted.
  useEffect(() => {
    if (!preview?.startsWith("blob:")) return;
    return () => URL.revokeObjectURL(preview);
  }, [preview]);

  useEffect(() => {
    if (!toast) return;
    const timer = window.setTimeout(() => setToast(null), 4500);
    return () => window.clearTimeout(timer);
  }, [toast]);

  useEffect(() => {
    if (
      selectedSticker &&
      !stickers.some((sticker) => sticker.id === selectedSticker)
    ) {
      setSelectedSticker(null);
    }
  }, [stickers, selectedSticker]);

  useEffect(() => {
    if (!frameId || shots.length === 0) return;

    let cancelled = false;
    setFrameError(null);
    setError(null);

    const draw = async () => {
      if (cancelled) return;
      const request = requestRef.current + 1;
      requestRef.current = request;

      try {
        const canvas = await renderStrip(
          {
            frameId,
            look,
            caption,
            showDate,
            date: capturedAt.current,
          },
          shots,
          1,
        );
        const url = await canvasToUrl(canvas);

        if (cancelled || request !== requestRef.current) {
          if (url.startsWith("blob:")) URL.revokeObjectURL(url);
          return;
        }

        setError(null);
        setFrameError(null);
        setPreview(url);
      } catch (caught) {
        if (cancelled) return;
        const message =
          caught instanceof Error
            ? caught.message
            : "Could not prepare the preview.";
        setFrameError(message);
        setError(message);
        setToast({ kind: "error", message });
      }
    };

    const timer = window.setTimeout(() => void draw(), PREVIEW_DEBOUNCE_MS);
    // Canvas only sees fonts that have loaded; redraw once Caveat is ready.
    if (typeof document !== "undefined" && document.fonts) {
      void document.fonts.ready.then(() => void draw());
    }

    return () => {
      cancelled = true;
      window.clearTimeout(timer);
    };
  }, [frameId, shots, look, caption, showDate]);

  const makeAnother = () => {
    // The capture step unmounts before this screen, but releasing streams here
    // makes a fresh booth deterministic even if something was left open.
    stopAllCameras();
    releaseShots(useBoothStore.getState().shots);
    reset();
  };

  const run = async (action: ExportAction) => {
    if (!frame || !frameId || shots.length === 0 || busy || frameError) return;

    setBusy(action);
    setError(null);

    const config = {
      frameId,
      look,
      caption,
      showDate,
      date: capturedAt.current,
      stickers,
    };
    const filename = `snapbooth-${frame.id}`;

    try {
      if (action === "png") {
        await downloadPng(config, shots, filename);
        setToast({ kind: "success", message: "PNG downloaded." });
      } else if (action === "jpg") {
        await downloadJpg(config, shots, filename);
        setToast({ kind: "success", message: "JPG downloaded." });
      } else if (action === "share") {
        const result = await shareFile(config, shots, {
          filename,
          title: "SnapBooth strip",
          text: caption || undefined,
        });
        if (result === "shared") {
          setToast({ kind: "success", message: "Shared." });
        } else if (result === "downloaded") {
          setToast({
            kind: "info",
            message: "Sharing isn't available here, so the strip was downloaded.",
          });
        }
      } else if (action === "copy") {
        await copyToClipboard(config, shots);
        setToast({ kind: "success", message: "Copied to your clipboard." });
      } else {
        await downloadPrintSheet(config, shots, `${filename}-print-sheet`);
        setToast({
          kind: "success",
          message: `Print sheet downloaded (${PRINT_SHEET.width} × ${PRINT_SHEET.height} px).`,
        });
      }
    } catch (caught) {
      const message =
        caught instanceof Error
          ? caught.message
          : "Something went wrong while exporting.";
      if (caught instanceof FrameLoadError) {
        setFrameError(message);
        setError(message);
      }
      setToast({ kind: "error", message });
    } finally {
      setBusy(null);
    }
  };

  const beginGesture = (
    event: ReactPointerEvent<HTMLElement>,
    sticker: Sticker,
    mode: GestureMode,
  ) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;

    const overlay = overlayRef.current;
    if (!overlay) return;

    event.preventDefault();
    event.stopPropagation();
    setSelectedSticker(sticker.id);

    const rect = overlay.getBoundingClientRect();
    let startHalfWidth = 0;

    if (mode === "resize") {
      const definition = getSticker(sticker.stickerId);
      const aspect = definition ? definition.width / definition.height : 1;
      const angle = (-sticker.rotation * Math.PI) / 180;
      const cos = Math.cos(angle);
      const sin = Math.sin(angle);
      const pointerX = event.clientX - (rect.left + sticker.x * rect.width);
      const pointerY = event.clientY - (rect.top + sticker.y * rect.height);
      const localX = pointerX * cos - pointerY * sin;
      const localY = pointerX * sin + pointerY * cos;
      startHalfWidth = Math.max(Math.abs(localX), Math.abs(localY) * aspect);
    }

    gestureRef.current = {
      mode,
      id: sticker.id,
      rect,
      startX: event.clientX,
      startY: event.clientY,
      startHalfWidth,
      sticker: { ...sticker },
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveGesture = (event: ReactPointerEvent<HTMLElement>) => {
    const gesture = gestureRef.current;
    if (!gesture) return;

    const { rect, sticker } = gesture;
    const dx = event.clientX - gesture.startX;
    const dy = event.clientY - gesture.startY;

    if (!gesture.moved) {
      if (Math.hypot(dx / rect.width, dy / rect.height) < 0.004) return;
      gesture.moved = true;
      snapshotStickers();
    }

    event.preventDefault();

    if (gesture.mode === "move") {
      updateSticker(gesture.id, {
        x: clamp01(sticker.x + dx / rect.width),
        y: clamp01(sticker.y + dy / rect.height),
      });
      return;
    }

    const centerX = rect.left + sticker.x * rect.width;
    const centerY = rect.top + sticker.y * rect.height;

    if (gesture.mode === "rotate") {
      const degrees =
        (Math.atan2(event.clientY - centerY, event.clientX - centerX) * 180) /
          Math.PI +
        90;
      updateSticker(gesture.id, { rotation: normalizeDegrees(degrees) });
      return;
    }

    const definition = getSticker(sticker.stickerId);
    const aspect = definition ? definition.width / definition.height : 1;
    const angle = (-sticker.rotation * Math.PI) / 180;
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const pointerX = event.clientX - centerX;
    const pointerY = event.clientY - centerY;
    const localX = pointerX * cos - pointerY * sin;
    const localY = pointerX * sin + pointerY * cos;
    const halfWidth = Math.max(Math.abs(localX), Math.abs(localY) * aspect);

    updateSticker(gesture.id, {
      size: clampStickerSize(
        sticker.size + (2 * (halfWidth - gesture.startHalfWidth)) / rect.width,
      ),
    });
  };

  const endGesture = (event: ReactPointerEvent<HTMLElement>) => {
    gestureRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  const addStickerToStrip = (stickerId: string) => {
    const sticker = createSticker(stickerId);
    addSticker(sticker);
    setSelectedSticker(sticker.id);
  };

  const undoLastSticker = () => {
    undoStickers();
    setSelectedSticker(null);
  };

  const deleteSticker = (id: string) => {
    removeSticker(id);
    setSelectedSticker(null);
  };

  const exportSize = frame ? stripMetrics(frame, 2) : null;
  const length = countGraphemes(caption);
  const disabled = shots.length === 0 || busy !== null || frameError !== null;

  if (!frame || shots.length === 0) {
    return (
      <p className="text-sm text-ink-soft">
        {frame
          ? "No shots yet. Go back to capture and take some."
          : "Finish the earlier steps to see your strip."}
      </p>
    );
  }

  return (
    <>
      <div className="grid gap-10 lg:grid-cols-[minmax(0,1fr)_minmax(0,320px)] lg:items-start lg:gap-12">
        <div className="min-w-0">
          <div className="flex items-center justify-between gap-4 border-b border-line pb-4">
            <h3 className="font-display text-lg tracking-[0.06em] uppercase">
              Print preview
            </h3>
            {exportSize ? (
              <span className="text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                {exportSize.width} × {exportSize.height} px
              </span>
            ) : null}
          </div>

          <div className="mt-5 flex justify-center border border-line-strong bg-surface p-5 sm:p-8">
            {preview ? (
              <div className="relative inline-flex max-w-full">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={preview}
                  alt={`Your ${frame.name} photo strip`}
                  draggable={false}
                  className="block max-h-[68vh] w-auto max-w-full select-none shadow-strip"
                />
                <div
                  ref={overlayRef}
                  className="absolute inset-0"
                  onPointerDown={() => setSelectedSticker(null)}
                >
                  {stickers.map((sticker) => {
                    const definition = getSticker(sticker.stickerId);
                    if (!definition) return null;
                    const selected = selectedSticker === sticker.id;

                    return (
                      <div
                        key={sticker.id}
                        data-sticker-id={sticker.id}
                        className={cn(
                          "absolute cursor-grab touch-none select-none active:cursor-grabbing",
                          selected
                            ? "z-10 outline outline-2 outline-offset-2 outline-brand"
                            : "z-0",
                        )}
                        style={{
                          left: `${sticker.x * 100}%`,
                          top: `${sticker.y * 100}%`,
                          width: `${sticker.size * 100}%`,
                          aspectRatio: `${definition.width} / ${definition.height}`,
                          transform: `translate(-50%, -50%) rotate(${sticker.rotation}deg)`,
                        }}
                        onPointerDown={(event) =>
                          beginGesture(event, sticker, "move")
                        }
                        onPointerMove={moveGesture}
                        onPointerUp={endGesture}
                        onPointerCancel={endGesture}
                        onLostPointerCapture={() => {
                          gestureRef.current = null;
                        }}
                      >
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={definition.src}
                          alt=""
                          draggable={false}
                          className="pointer-events-none size-full select-none"
                        />

                        {selected ? (
                          <>
                            <span
                              aria-hidden="true"
                              className="absolute -top-4 left-1/2 h-4 w-px -translate-x-1/2 bg-ink/60"
                            />
                            <button
                              type="button"
                              aria-label="Rotate sticker"
                              title="Rotate sticker"
                              onPointerDown={(event) =>
                                beginGesture(event, sticker, "rotate")
                              }
                              onPointerMove={moveGesture}
                              onPointerUp={endGesture}
                              onPointerCancel={endGesture}
                              onLostPointerCapture={() => {
                                gestureRef.current = null;
                              }}
                              className="absolute -top-9 left-1/2 grid size-7 -translate-x-1/2 touch-none place-items-center rounded-full border border-ink bg-paper text-ink shadow-lift"
                            >
                              <RotateCw className="size-3.5" aria-hidden="true" />
                            </button>
                            <button
                              type="button"
                              aria-label="Resize sticker"
                              title="Resize sticker"
                              onPointerDown={(event) =>
                                beginGesture(event, sticker, "resize")
                              }
                              onPointerMove={moveGesture}
                              onPointerUp={endGesture}
                              onPointerCancel={endGesture}
                              onLostPointerCapture={() => {
                                gestureRef.current = null;
                              }}
                              className="absolute -right-3 -bottom-3 grid size-7 touch-none place-items-center rounded-full border border-ink bg-paper text-ink shadow-lift"
                            >
                              <span className="block size-2.5 border-r-2 border-b-2 border-ink" />
                            </button>
                            <button
                              type="button"
                              aria-label="Delete sticker"
                              title="Delete sticker"
                              onPointerDown={(event) => event.stopPropagation()}
                              onClick={(event) => {
                                event.stopPropagation();
                                deleteSticker(sticker.id);
                              }}
                              className="absolute -top-3 -right-3 grid size-7 place-items-center rounded-full border border-ink bg-ink text-paper shadow-lift"
                            >
                              <Trash2 className="size-3.5" aria-hidden="true" />
                            </button>
                          </>
                        ) : null}
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="mx-auto flex aspect-[2/3] w-full max-w-[260px] items-center justify-center border border-line bg-paper">
                <Loader2
                  className="size-5 animate-spin text-ink-soft"
                  aria-hidden="true"
                />
                <span className="sr-only">Rendering your strip</span>
              </div>
            )}
          </div>

          {error ? (
            <p role="alert" className="mt-3 text-xs text-brand">
              {error}
            </p>
          ) : null}
        </div>

        <aside className="lg:sticky lg:top-24">
          <div className="border border-line">
            <div className="border-b border-line px-4 py-3">
              <span className="text-[0.56rem] font-semibold tracking-[0.26em] text-ink-soft uppercase">
                Finish
              </span>
            </div>

            <div className="space-y-5 p-4">
              <div>
                <label
                  htmlFor="strip-caption"
                  className="flex items-center justify-between text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase"
                >
                  Caption
                  <span className="tabular-nums">
                    {length}/{MAX_CAPTION_CHARS}
                  </span>
                </label>
                <input
                  id="strip-caption"
                  type="text"
                  value={caption}
                  onChange={(event) =>
                    setCaption(clampCaption(event.target.value))
                  }
                  placeholder="Good times…"
                  className="mt-2 h-11 w-full border border-line-strong bg-paper px-3 text-xl text-ink outline-none transition-colors focus:border-ink"
                  style={{ fontFamily: "var(--font-caption-face)" }}
                />
                <p
                  aria-hidden="true"
                  className="mt-3 min-h-[1.5rem] truncate text-center text-2xl leading-tight text-ink"
                  style={{ fontFamily: "var(--font-caption-face)" }}
                >
                  {caption || "Your caption"}
                </p>
              </div>

              <button
                type="button"
                onClick={() => setShowDate(!showDate)}
                aria-pressed={showDate}
                className={cn(
                  "flex w-full items-center justify-between border px-3 py-2.5 text-[0.56rem] font-semibold tracking-[0.2em] uppercase transition-colors",
                  showDate
                    ? "border-ink bg-ink text-paper"
                    : "border-line-strong text-ink-soft hover:border-ink hover:text-ink",
                )}
              >
                <span className="flex items-center gap-2">
                  <Calendar className="size-3.5" strokeWidth={1.6} aria-hidden="true" />
                  Date stamp
                </span>
                {showDate ? "On" : "Off"}
              </button>

              <div className="border-t border-line pt-4">
                <div className="flex items-center justify-between gap-3">
                  <span className="text-[0.56rem] font-semibold tracking-[0.22em] text-ink-soft uppercase">
                    Stickers
                  </span>
                  <button
                    type="button"
                    onClick={undoLastSticker}
                    disabled={stickerHistory.length === 0}
                    className="flex items-center gap-1.5 text-[0.54rem] font-semibold tracking-[0.18em] text-ink-soft uppercase underline decoration-line-strong underline-offset-4 transition-colors hover:text-ink disabled:opacity-40"
                  >
                    <Undo2 className="size-3" aria-hidden="true" />
                    Undo
                  </button>
                </div>

                <div className="mt-2 grid grid-cols-4 gap-1.5">
                  {STICKERS.map((sticker) => (
                    <button
                      key={sticker.id}
                      type="button"
                      onClick={() => addStickerToStrip(sticker.id)}
                      aria-label={`Add ${sticker.name} sticker`}
                      title={`Add ${sticker.name} sticker`}
                      className="grid aspect-square place-items-center border border-line-strong bg-paper p-1.5 transition-colors hover:border-ink"
                    >
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={sticker.src}
                        alt=""
                        draggable={false}
                        className="size-full select-none object-contain"
                      />
                    </button>
                  ))}
                </div>

                <p className="mt-2 text-[0.58rem] leading-relaxed text-ink-soft">
                  Tap to add. Drag to move; the round handles resize and rotate.
                </p>
              </div>

              <div className="space-y-2">
                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() => void run("png")}
                    disabled={disabled}
                    className="w-full"
                  >
                    {busy === "png" ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Download aria-hidden="true" />
                    )}
                    PNG
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() => void run("jpg")}
                    disabled={disabled}
                    className="w-full"
                  >
                    {busy === "jpg" ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Download aria-hidden="true" />
                    )}
                    JPG
                  </Button>
                </div>

                <div className="grid grid-cols-2 gap-2">
                  <Button
                    type="button"
                    size="md"
                    onClick={() => void run("share")}
                    disabled={disabled}
                    className="w-full"
                  >
                    {busy === "share" ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <Share2 aria-hidden="true" />
                    )}
                    Share
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    size="md"
                    onClick={() => void run("copy")}
                    disabled={disabled}
                    className="w-full"
                  >
                    {busy === "copy" ? (
                      <Loader2 className="animate-spin" aria-hidden="true" />
                    ) : (
                      <ClipboardCopy aria-hidden="true" />
                    )}
                    Copy
                  </Button>
                </div>

                <Button
                  type="button"
                  variant="secondary"
                  size="md"
                  onClick={() => void run("print")}
                  disabled={disabled}
                  className="w-full"
                >
                  {busy === "print" ? (
                    <Loader2 className="animate-spin" aria-hidden="true" />
                  ) : (
                    <Printer aria-hidden="true" />
                  )}
                  Print sheet (4 × 6 in)
                </Button>

                <Button
                  type="button"
                  variant="ghost"
                  size="md"
                  onClick={makeAnother}
                  disabled={busy !== null}
                  className="w-full"
                >
                  <RotateCcw aria-hidden="true" />
                  Make another
                </Button>
              </div>

              <p className="text-xs leading-relaxed text-ink-soft">
                The preview is drawn at 1×. Downloads and shares use the 2× strip
                ({exportSize?.width} × {exportSize?.height} px); the print sheet
                is 4 × 6in at {PRINT_SHEET.dpi} DPI.
              </p>
            </div>
          </div>
        </aside>
      </div>

      {toast ? (
        <div
          role={toast.kind === "error" ? "alert" : "status"}
          aria-live="polite"
          className={cn(
            "fixed bottom-6 left-1/2 z-50 max-w-[calc(100vw-2rem)] -translate-x-1/2 border px-4 py-2.5 text-center text-[0.58rem] font-semibold tracking-[0.16em] uppercase shadow-lift",
            toast.kind === "error"
              ? "border-brand bg-brand text-paper"
              : "border-ink bg-ink text-paper",
          )}
        >
          {toast.message}
        </div>
      ) : null}
    </>
  );
}
