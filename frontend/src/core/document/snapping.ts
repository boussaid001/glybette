/**
 * Smart-guide snapping — pure geometry. Given a moving box and static boxes
 * (slide edges/centers are passed in as synthetic lines), compute the best
 * snap correction plus the guide lines to draw. Threshold in slide units.
 */
export type SnapGuides = {
  dx: number;
  dy: number;
  verticals: number[];
  horizontals: number[];
};

export type Box = { x: number; y: number; width: number; height: number };

const THRESHOLD = 8;

function edges(b: Box) {
  return {
    xs: [b.x, b.x + b.width / 2, b.x + b.width],
    ys: [b.y, b.y + b.height / 2, b.y + b.height],
  };
}

/** Compute the snap for a moving box against static boxes within a slide. */
export function computeSnap(
  moving: Box,
  statics: readonly Box[],
  slideWidth: number,
  slideHeight: number,
  threshold = THRESHOLD,
): SnapGuides {
  const me = edges(moving);
  // candidate lines: slide edges/centers + each static box's edges/centers
  const xs: number[] = [0, slideWidth / 2, slideWidth];
  const ys: number[] = [0, slideHeight / 2, slideHeight];
  for (const b of statics) {
    const e = edges(b);
    xs.push(...e.xs);
    ys.push(...e.ys);
  }

  let bestX: { delta: number; line: number } | null = null;
  for (const line of xs) {
    for (const edge of me.xs) {
      const delta = line - edge;
      if (Math.abs(delta) <= threshold && (!bestX || Math.abs(delta) < Math.abs(bestX.delta))) {
        bestX = { delta, line };
      }
    }
  }
  let bestY: { delta: number; line: number } | null = null;
  for (const line of ys) {
    for (const edge of me.ys) {
      const delta = line - edge;
      if (Math.abs(delta) <= threshold && (!bestY || Math.abs(delta) < Math.abs(bestY.delta))) {
        bestY = { delta, line };
      }
    }
  }

  return {
    dx: bestX?.delta ?? 0,
    dy: bestY?.delta ?? 0,
    verticals: bestX ? [bestX.line] : [],
    horizontals: bestY ? [bestY.line] : [],
  };
}
