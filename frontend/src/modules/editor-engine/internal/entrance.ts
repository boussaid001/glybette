import type { Element as DocElement } from "@core/document";

/** Playback progress of one element's entrance at time t — pure geometry. */
export function entranceProgress(
  animation: DocElement["animation"],
  timeMs: number,
): { opacity: number; dx: number; dy: number; scale: number; chars: number | null } {
  if (!animation) return { opacity: 1, dx: 0, dy: 0, scale: 1, chars: null };
  const t = Math.max(0, Math.min(1, (timeMs - animation.delayMs) / Math.max(1, animation.durationMs)));
  // ease-out cubic — snappy arrival, no overshoot
  const e = 1 - Math.pow(1 - t, 3);
  const inv = 1 - e;
  switch (animation.type) {
    case "fade":
      return { opacity: e, dx: 0, dy: 0, scale: 1, chars: null };
    case "rise":
      return { opacity: e, dx: 0, dy: inv * 56, scale: 1, chars: null };
    case "pan":
      return { opacity: e, dx: inv * -72, dy: 0, scale: 1, chars: null };
    case "pop":
      return { opacity: Math.min(1, e * 1.6), dx: 0, dy: 0, scale: 0.55 + 0.45 * e, chars: null };
    case "zoom":
      return { opacity: e, dx: 0, dy: 0, scale: 1.25 - 0.25 * e, chars: null };
    case "typewriter":
      return { opacity: 1, dx: 0, dy: 0, scale: 1, chars: Math.floor(e * 1.0 * 1000) / 1000 };
    default:
      return { opacity: 1, dx: 0, dy: 0, scale: 1, chars: null };
  }
}
