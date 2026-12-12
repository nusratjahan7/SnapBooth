/**
 * Privacy-friendly analytics.
 *
 * Plausible is cookieless and receives only event names plus coarse properties.
 * Never pass photo data, file names, room codes, or anything identifying.
 */
export type AnalyticsProps = Record<string, string | number | boolean>;

type Plausible = (event: string, options?: { props?: AnalyticsProps }) => void;

declare global {
  interface Window {
    plausible?: Plausible;
    doNotTrack?: string | null;
  }
}

function doNotTrack(): boolean {
  if (typeof navigator === "undefined") return false;
  const nav = navigator as Navigator & { doNotTrack?: string | null };
  return nav.doNotTrack === "1" || window.doNotTrack === "1";
}

export function track(event: string, props?: AnalyticsProps): void {
  if (typeof window === "undefined") return;
  if (doNotTrack()) return;

  try {
    const plausible = window.plausible;
    if (typeof plausible === "function") {
      plausible(event, props ? { props } : undefined);
    }
  } catch {
    // Analytics must never break a capture.
  }
}
