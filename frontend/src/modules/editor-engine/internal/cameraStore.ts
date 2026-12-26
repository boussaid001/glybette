import { create } from 'zustand'
import type { Camera } from '@core/camera'
import { createCamera, panBy, resizeViewport, zoomAt } from '@core/camera'
import type { Point } from '@core/geometry'

/**
 * Ephemeral editor state — camera is NOT part of the document: it is neither
 * undoable nor persisted. Owned exclusively by this module; read access for
 * other modules goes through the public barrel only.
 */
interface CameraStoreState {
  camera: Camera
  setViewport: (width: number, height: number) => void
  pan: (deltaScreenX: number, deltaScreenY: number) => void
  zoomAtPoint: (anchor: Point, factor: number) => void
}

export const useCameraStore = create<CameraStoreState>()((set) => ({
  camera: createCamera(0, 0),
  setViewport: (width, height) =>
    set((state) => ({ camera: resizeViewport(state.camera, width, height) })),
  pan: (deltaScreenX, deltaScreenY) =>
    set((state) => ({ camera: panBy(state.camera, deltaScreenX, deltaScreenY) })),
  zoomAtPoint: (anchor, factor) =>
    set((state) => ({ camera: zoomAt(state.camera, anchor, factor) })),
}))

// Dev/test hook — lets E2E harnesses convert between world and screen space.
if (import.meta.env.DEV && typeof window !== "undefined") {
  (window as unknown as { __cameraStore: typeof useCameraStore }).__cameraStore = useCameraStore
}
