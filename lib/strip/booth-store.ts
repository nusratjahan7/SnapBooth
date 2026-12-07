"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import type { CapturedShot, TimerSeconds } from "@/lib/camera/types";
import { framesForLayout, getFrame } from "@/lib/strip/frames";
import type { StripLayoutId } from "@/lib/strip/types";

export const STEP_IDS = ["experience", "frame", "capture"] as const;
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
  setLayout: (layout: StripLayoutId) => void;
  setFrame: (frame: string) => void;
  setTimerSeconds: (seconds: TimerSeconds) => void;
  toggleSound: () => void;
  addShot: (shot: CapturedShot) => void;
  removeShot: (index: number) => void;
  clearShots: () => void;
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
};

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
        set({ layout, frame: first?.id ?? null, shots: [] });
      },
      setFrame: (frame) => set({ frame, shots: [] }),
      setTimerSeconds: (timerSeconds) => set({ timerSeconds }),
      toggleSound: () => set({ soundEnabled: !get().soundEnabled }),
      addShot: (shot) => set({ shots: [...get().shots, shot] }),
      removeShot: (index) =>
        set({ shots: get().shots.filter((_, i) => i !== index) }),
      clearShots: () => set({ shots: [] }),
      next: () => set({ step: Math.min(get().step + 1, STEP_IDS.length - 1) }),
      back: () => set({ step: Math.max(get().step - 1, 0) }),
      goTo: (step) =>
        set({ step: Math.max(0, Math.min(step, STEP_IDS.length - 1)) }),
      reset: () => set({ ...initial }),
    }),
    {
      name: "snapbooth:booth-draft",
      storage: createJSONStorage(() => sessionStorage),
      // Hydrate after mount so server HTML always matches the first paint.
      skipHydration: true,
      // Canvases can't be serialised — only persist the choices.
      partialize: (state) => ({
        step: state.step,
        layout: state.layout,
        frame: state.frame,
        timerSeconds: state.timerSeconds,
        soundEnabled: state.soundEnabled,
      }),
    },
  ),
);
