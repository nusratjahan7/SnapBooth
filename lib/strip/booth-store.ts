"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CapturedShot, TimerSeconds } from "@/lib/camera/types";
import { DEFAULT_LOOK, type FilterId, type Look } from "@/lib/filters/types";
import { selectDraft } from "@/lib/strip/draft";
import { framesForLayout, getFrame } from "@/lib/strip/frames";
import type { Sticker } from "@/lib/strip/stickers";
import type { StripLayoutId } from "@/lib/strip/types";

export const STEP_IDS = [
  "experience",
  "frame",
  "capture",
  "review",
  "result",
] as const;
export type StepId = (typeof STEP_IDS)[number];

type BoothState = {
  step: number;
  layout: StripLayoutId | null;
  frame: string | null;
  /** Self-timer length in seconds, used by the capture countdown. */
  timerSeconds: TimerSeconds;
  /** Whether the shutter click plays. */
  soundEnabled: boolean;
  /** Captured 4:3 frames, in shot order. Kept in memory only. */
  shots: CapturedShot[];
  /** Non-destructive colour grade applied to every shot. */
  look: Look;
  /** Handwritten line printed in the strip footer. */
  caption: string;
  /** Whether the export carries the capture date. */
  showDate: boolean;
  /** Normalized stickers drawn on top of the finished strip. */
  stickers: Sticker[];
  /** Previous sticker snapshots, newest last. */
  stickerHistory: Sticker[][];
  /**
   * When set, the capture step is re-shooting this one index instead of the
   * whole sequence, and returns to review when it lands.
   */
  retakeIndex: number | null;
  setLayout: (layout: StripLayoutId) => void;
  setFrame: (frame: string) => void;
  setTimerSeconds: (seconds: TimerSeconds) => void;
  toggleSound: () => void;
  addShot: (shot: CapturedShot) => void;
  replaceShot: (index: number, shot: CapturedShot) => void;
  removeShot: (index: number) => void;
  clearShots: () => void;
  setLook: (patch: Partial<Look>) => void;
  setFilter: (filter: FilterId) => void;
  setBrightness: (value: number) => void;
  setContrast: (value: number) => void;
  toggleSoftSkin: () => void;
  toggleVignette: () => void;
  setCaption: (caption: string) => void;
  setShowDate: (showDate: boolean) => void;
  addSticker: (sticker: Sticker) => void;
  updateSticker: (
    id: string,
    patch: Partial<Pick<Sticker, "x" | "y" | "size" | "rotation">>,
  ) => void;
  removeSticker: (id: string) => void;
  snapshotStickers: () => void;
  undoStickers: () => void;
  startRetake: (index: number) => void;
  cancelRetake: () => void;
  next: () => void;
  back: () => void;
  goTo: (step: number) => void;
  reset: () => void;
};

const initial = {
  step: 0,
  layout: null,
  frame: null,
  timerSeconds: 3 as TimerSeconds,
  soundEnabled: true,
  shots: [] as CapturedShot[],
  look: DEFAULT_LOOK,
  caption: "",
  showDate: false,
  stickers: [] as Sticker[],
  stickerHistory: [] as Sticker[][],
  retakeIndex: null as number | null,
};

const REVIEW_STEP = STEP_IDS.indexOf("review");

function withStickerSnapshot(
  stickers: Sticker[],
  history: Sticker[][],
): Sticker[][] {
  return [
    ...history.slice(-49),
    stickers.map((sticker) => ({ ...sticker })),
  ];
}

export const useBoothStore = create<BoothState>()(
  persist(
    (set, get) => ({
      ...initial,
      // Choosing a layout also picks its first frame, so the preview is never
      // empty and "Next" is immediately actionable.
      setLayout: (layout) => {
        const current = get().frame;
        const stillValid = getFrame(current)?.layout === layout;
        if (stillValid) {
          set({ layout });
          return;
        }
        const first = framesForLayout(layout)[0];
        // Switching layout invalidates captures taken against the old one.
        set({
          layout,
          frame: first?.id ?? null,
          shots: [],
          stickers: [],
          stickerHistory: [],
          retakeIndex: null,
        });
      },
      setFrame: (frame) =>
        set({
          frame,
          shots: [],
          stickers: [],
          stickerHistory: [],
          retakeIndex: null,
        }),
      setTimerSeconds: (timerSeconds) => set({ timerSeconds }),
      toggleSound: () => set({ soundEnabled: !get().soundEnabled }),

      addShot: (shot) => {
        const { retakeIndex, shots } = get();
        if (retakeIndex !== null) {
          const next = [...shots];
          next[retakeIndex] = shot;
          // A retake drops the user straight back on review.
          set({ shots: next, retakeIndex: null, step: REVIEW_STEP });
          return;
        }
        set({ shots: [...shots, shot] });
      },
      replaceShot: (index, shot) => {
        const next = [...get().shots];
        next[index] = shot;
        set({ shots: next });
      },
      removeShot: (index) =>
        set({ shots: get().shots.filter((_, i) => i !== index) }),
      clearShots: () =>
        set({
          shots: [],
          stickers: [],
          stickerHistory: [],
          retakeIndex: null,
        }),

      setLook: (patch) => set({ look: { ...get().look, ...patch } }),
      setFilter: (filter) => set({ look: { ...get().look, filter } }),
      setBrightness: (brightness) =>
        set({ look: { ...get().look, brightness } }),
      setContrast: (contrast) => set({ look: { ...get().look, contrast } }),
      toggleSoftSkin: () =>
        set({ look: { ...get().look, softSkin: !get().look.softSkin } }),
      toggleVignette: () =>
        set({ look: { ...get().look, vignette: !get().look.vignette } }),
      setCaption: (caption) => set({ caption }),
      setShowDate: (showDate) => set({ showDate }),

      addSticker: (sticker) => {
        const { stickers, stickerHistory } = get();
        set({
          stickers: [...stickers, sticker],
          stickerHistory: withStickerSnapshot(stickers, stickerHistory),
        });
      },
      updateSticker: (id, patch) =>
        set({
          stickers: get().stickers.map((sticker) =>
            sticker.id === id ? { ...sticker, ...patch } : sticker,
          ),
        }),
      removeSticker: (id) => {
        const { stickers, stickerHistory } = get();
        set({
          stickers: stickers.filter((sticker) => sticker.id !== id),
          stickerHistory: withStickerSnapshot(stickers, stickerHistory),
        });
      },
      snapshotStickers: () => {
        const { stickers, stickerHistory } = get();
        set({
          stickerHistory: withStickerSnapshot(stickers, stickerHistory),
        });
      },
      undoStickers: () => {
        const { stickerHistory } = get();
        const previous = stickerHistory.at(-1);
        if (!previous) return;
        set({
          stickers: previous.map((sticker) => ({ ...sticker })),
          stickerHistory: stickerHistory.slice(0, -1),
        });
      },

      startRetake: (index) =>
        set({
          retakeIndex: index,
          step: STEP_IDS.indexOf("capture"),
        }),
      cancelRetake: () => set({ retakeIndex: null }),

      next: () => set({ step: Math.min(get().step + 1, STEP_IDS.length - 1) }),
      back: () =>
        set({
          step: Math.max(get().step - 1, 0),
          // Leaving capture abandons a pending retake.
          retakeIndex: null,
        }),
      goTo: (step) =>
        set({
          step: Math.max(0, Math.min(step, STEP_IDS.length - 1)),
          retakeIndex: null,
        }),
      reset: () => set({ ...initial }),
    }),
    {
      name: "snapbooth:booth-draft",
      storage: createJSONStorage(() => sessionStorage),
      // Hydrate after mount so server HTML always matches the first paint.
      skipHydration: true,
      // Canvases can't be serialised — only persist the choices.
      partialize: (state) => selectDraft(state),
    },
  ),
);
