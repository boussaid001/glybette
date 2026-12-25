const FIT_PADDING = 90;

/** Zoom + center the camera so the whole slide fits the viewport. */
export function fitCamera(vw: number, vh: number, docW: number, docH: number) {
  const zoom = Math.min((vw - FIT_PADDING * 2) / docW, (vh - FIT_PADDING * 2) / docH);
  const clamped = Math.max(0.1, Math.min(zoom, 1.5));
  return {
    centerX: docW / 2,
    centerY: docH / 2,
    zoom: clamped,
    viewportWidth: vw,
    viewportHeight: vh,
  };
}
