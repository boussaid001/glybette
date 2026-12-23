import type { Point } from './point'

/**
 * Axis-aligned bounding box. `x`/`y` is the top-left corner in world units.
 * The spatial index, viewport culling, and marquee selection all speak this type.
 */
export interface Rect {
  readonly x: number
  readonly y: number
  readonly width: number
  readonly height: number
}

export function rect(x: number, y: number, width: number, height: number): Rect {
  return { x, y, width, height }
}

/** Two rects intersect if they share any area. Edge-touching counts as intersecting. */
export function rectsIntersect(a: Rect, b: Rect): boolean {
  return (
    a.x <= b.x + b.width &&
    b.x <= a.x + a.width &&
    a.y <= b.y + b.height &&
    b.y <= a.y + a.height
  )
}

export function rectContainsPoint(r: Rect, p: Point): boolean {
  return p.x >= r.x && p.x <= r.x + r.width && p.y >= r.y && p.y <= r.y + r.height
}

/** Smallest rect containing both inputs. Used to grow dirty regions and group bounds. */
export function rectUnion(a: Rect, b: Rect): Rect {
  const x = Math.min(a.x, b.x)
  const y = Math.min(a.y, b.y)
  return {
    x,
    y,
    width: Math.max(a.x + a.width, b.x + b.width) - x,
    height: Math.max(a.y + a.height, b.y + b.height) - y,
  }
}

/** A rect is invisible if it has no positive area. */
export function rectIsEmpty(r: Rect): boolean {
  return r.width <= 0 || r.height <= 0
}
