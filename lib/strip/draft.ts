import type { TimerSeconds } from "../camera/types.ts";
import type { Look } from "../filters/types.ts";
import type { StripLayoutId } from "./types.ts";

/** The only booth state that may be written to sessionStorage. */
export type BoothDraft = {
  step: number;
  layout: StripLayoutId | null;
  frame: string | null;
  timerSeconds: TimerSeconds;
  soundEnabled: boolean;
  look: Look;
  caption: string;
  showDate: boolean;
};

type DraftSource = BoothDraft & {
  /** Explicitly present so callers prove the shots are dropped. */
  shots?: readonly unknown[];
};

/**
 * Whitelist the persisted draft.
 *
 * Captures live only in memory as canvases + data URLs. Persisting them would
 * put full photos into sessionStorage (and make every autosave huge), so the
 * snapshot never includes `shots`, `retakeIndex`, or callbacks.
 */
export function selectDraft(state: DraftSource): BoothDraft {
  return {
    step: state.step,
    layout: state.layout,
    frame: state.frame,
    timerSeconds: state.timerSeconds,
    soundEnabled: state.soundEnabled,
    look: state.look,
    caption: state.caption,
    showDate: state.showDate,
  };
}
