import type { Point } from '../geometry/point'

/**
 * The camera maps between world space (infinite, zoom-independent) and screen
 * space (CSS pixels in the viewport). It is center-based: `centerX`/`centerY`
 * is the world point shown at the middle of the viewport. Never compose screen
 * offsets by hand — always go through `screenToWorld`/`worldToScreen`.
 */
export interface Camera {
  readonly centerX: number
  readonly centerY: number
  /** Screen pixels per world unit. 1 = 100%. */
  readonly zoom: number
  readonly viewportWidth: number
  readonly viewportHeight: number
}

export const MIN_ZOOM = 0.1
export const MAX_ZOOM = 8

export function createCamera(viewportWidth: number, viewportHeight: number): Camera {
  return { centerX: 0, centerY: 0, zoom: 1, viewportWidth, viewportHeight }
}

export function clampZoom(zoom: number): number {
  return Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, zoom))
}

/** Convert a screen position (CSS px relative to the canvas element) to world units. */
export function screenToWorld(camera: Camera, screen: Point): Point {
  return {
    x: camera.centerX + (screen.x - camera.viewportWidth / 2) / camera.zoom,
    y: camera.centerY + (screen.y - camera.viewportHeight / 2) / camera.zoom,
  }
}

/** Convert a world position to screen pixels relative to the canvas element. */
export function worldToScreen(camera: Camera, world: Point): Point {
  return {
    x: (world.x - camera.centerX) * camera.zoom + camera.viewportWidth / 2,
    y: (world.y - camera.centerY) * camera.zoom + camera.viewportHeight / 2,
  }
}

/** Pan by a screen-space delta (e.g. pointer movement in CSS px). */
export function panBy(camera: Camera, deltaScreenX: number, deltaScreenY: number): Camera {
  return {
    ...camera,
    centerX: camera.centerX - deltaScreenX / camera.zoom,
    centerY: camera.centerY - deltaScreenY / camera.zoom,
  }
}

/**
 * Zoom anchored at a screen point: the world point under the cursor stays
 * fixed on screen. Factor > 1 zooms in, < 1 zooms out. Result is clamped.
 */
export function zoomAt(camera: Camera, anchor: Point, factor: number): Camera {
  const zoom = clampZoom(camera.zoom * factor)
  if (zoom === camera.zoom) return camera
  const anchorWorldBefore = screenToWorld(camera, anchor)
  return {
    ...camera,
    zoom,
    centerX: anchorWorldBefore.x - (anchor.x - camera.viewportWidth / 2) / zoom,
    centerY: anchorWorldBefore.y - (anchor.y - camera.viewportHeight / 2) / zoom,
  }
}

/** Resize the viewport without moving the world center. */
export function resizeViewport(camera: Camera, width: number, height: number): Camera {
  return { ...camera, viewportWidth: width, viewportHeight: height }
}
