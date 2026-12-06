"use client";

import { create } from "zustand";
import { createJSONStorage, persist } from "zustand/middleware";
import { framesForLayout, getFrame } from "@/lib/strip/frames";
import type { StripLayoutId } from "@/lib/strip/types";

export const STEP_IDS = ["experience", "frame"] as const;
export type StepId = (typeof STEP_IDS)[number];

type BoothState = {
  step: number;
  layout: StripLayoutId | null;
  frame: string | null;
  setLayout: (layout: StripLayoutId) => void;
  setFrame: (frame: string) => void;
  next: () => void;
  back: () => void;
  goTo: (step: number) => void;
  reset: () => void;
};

const initial = {
  step: 0,
  layout: null,
  frame: null,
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
        set({ layout, frame: first?.id ?? null });
      },
      setFrame: (frame) => set({ frame }),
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
      partialize: (state) => ({
        step: state.step,
        layout: state.layout,
        frame: state.frame,
      }),
    },
  ),
);
