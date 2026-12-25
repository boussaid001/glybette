import { useCallback, useEffect, useRef, useState } from "react";
import type { ImageElement } from "@core/document";
import { useImageEl } from "./useImageEl";

type Crop = { x: number; y: number; width: number; height: number };

/**
 * Crop editor — the image fills a preview canvas, drag pans the crop
 * window, the slider zooms. Apply writes the crop rectangle in source
 * pixels back onto the element.
 */
export function CropDialog({
  element,
  onApply,
  onClose,
}: {
  element: ImageElement;
  onApply: (crop: Crop) => void;
  onClose: () => void;
}) {
  const img = useImageEl(element.src);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [zoom, setZoom] = useState(1); // 1 = fit frame
  const [pan, setPan] = useState({ x: 0, y: 0 }); // fraction of overflow, 0..1
  const drag = useRef<{ x: number; y: number; panX: number; panY: number } | null>(null);

  const frameRatio = element.width / element.height;

  const draw = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas || !img) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const W = canvas.width;
    const H = canvas.height;

    // cover-fit the frame, then zoom beyond it
    const srcRatio = img.width / img.height;
    let cw: number, ch: number;
    if (srcRatio > frameRatio) {
      ch = img.height;
      cw = ch * frameRatio;
    } else {
      cw = img.width;
      ch = cw / frameRatio;
    }
    cw /= zoom;
    ch /= zoom;
    const maxX = img.width - cw;
    const maxY = img.height - ch;
    const cx = Math.max(0, Math.min(maxX, pan.x * maxX));
    const cy = Math.max(0, Math.min(maxY, pan.y * maxY));

    ctx.clearRect(0, 0, W, H);
    ctx.fillStyle = "#111";
    ctx.fillRect(0, 0, W, H);
    // draw crop window scaled into canvas
    ctx.drawImage(img, cx, cy, cw, ch, 0, 0, W, H);

    // rule-of-thirds grid
    ctx.strokeStyle = "rgba(255,255,255,0.35)";
    ctx.lineWidth = 1;
    for (const f of [1 / 3, 2 / 3]) {
      ctx.beginPath();
      ctx.moveTo(W * f, 0);
      ctx.lineTo(W * f, H);
      ctx.moveTo(0, H * f);
      ctx.lineTo(W, H * f);
      ctx.stroke();
    }
  }, [img, zoom, pan, frameRatio]);

  useEffect(() => { draw(); }, [draw]);

  // initialize pan/zoom from existing crop — derive during render when the
  // image first decodes (the async boundary), per React's adjust-state pattern
  const [prevImg, setPrevImg] = useState<HTMLImageElement | undefined>(undefined);
  if (img && img !== prevImg) {
    setPrevImg(img);
    if (element.crop) {
      const srcRatio = img.width / img.height;
      let cw: number, ch: number;
      if (srcRatio > frameRatio) {
        ch = img.height;
        cw = ch * frameRatio;
      } else {
        cw = img.width;
        ch = cw / frameRatio;
      }
      const z = cw / element.crop.width;
      setZoom(Math.max(1, z));
      const cwc = cw / Math.max(1, z);
      const chc = ch / Math.max(1, z);
      const maxX = img.width - cwc;
      const maxY = img.height - chc;
      setPan({
        x: maxX > 0 ? element.crop.x / maxX : 0,
        y: maxY > 0 ? element.crop.y / maxY : 0,
      });
    }
  }

  const computeCrop = (): Crop | null => {
    if (!img) return null;
    const srcRatio = img.width / img.height;
    let cw: number, ch: number;
    if (srcRatio > frameRatio) {
      ch = img.height;
      cw = ch * frameRatio;
    } else {
      cw = img.width;
      ch = cw / frameRatio;
    }
    cw /= zoom;
    ch /= zoom;
    const maxX = img.width - cw;
    const maxY = img.height - ch;
    return {
      x: Math.round(Math.max(0, Math.min(maxX, pan.x * maxX))),
      y: Math.round(Math.max(0, Math.min(maxY, pan.y * maxY))),
      width: Math.round(cw),
      height: Math.round(ch),
    };
  };

  const onPointerDown = (e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    drag.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };
  const onPointerMove = (e: React.PointerEvent) => {
    if (!drag.current) return;
    const canvas = canvasRef.current;
    if (!canvas) return;
    const dx = (e.clientX - drag.current.x) / canvas.width;
    const dy = (e.clientY - drag.current.y) / canvas.height;
    setPan({
      x: Math.max(0, Math.min(1, drag.current.panX - dx)),
      y: Math.max(0, Math.min(1, drag.current.panY - dy)),
    });
  };
  const onPointerUp = () => { drag.current = null; };

  return (
    <div className="ed-modal-veil" onClick={onClose} role="presentation">
      <div className="ed-crop" role="dialog" aria-label="Crop image" onClick={(e) => e.stopPropagation()}>
        <div className="ed-crop-head">
          <h2>Crop image</h2>
          <button type="button" className="ed-iconbtn" onClick={onClose} aria-label="Cancel crop">
            <svg viewBox="0 0 12 12" width="12" height="12"><path d="m2 2 8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>
        <div className="ed-crop-stage">
          <canvas
            ref={canvasRef}
            width={640}
            height={Math.round(640 / frameRatio)}
            className="ed-crop-canvas"
            onPointerDown={onPointerDown}
            onPointerMove={onPointerMove}
            onPointerUp={onPointerUp}
          />
        </div>
        <div className="ed-crop-controls">
          <label className="ed-crop-zoom">
            Zoom
            <input
              type="range" min={1} max={4} step={0.05}
              value={zoom}
              onChange={(e) => setZoom(Number(e.target.value))}
              aria-label="Crop zoom"
            />
            <em>{Math.round(zoom * 100)}%</em>
          </label>
          <div className="ed-crop-actions">
            <button type="button" className="ed-btn ed-btn-ghost" onClick={onClose}>Cancel</button>
            <button
              type="button"
              className="ed-btn ed-btn-primary"
              onClick={() => {
                const crop = computeCrop();
                if (crop) onApply(crop);
              }}
            >
              Apply crop
            </button>
          </div>
        </div>
        <p className="ed-crop-hint">Drag the image to position — the frame stays fixed.</p>
      </div>
    </div>
  );
}
