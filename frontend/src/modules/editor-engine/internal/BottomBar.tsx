import { useCallback, useEffect, useRef, useState } from "react";
import { useCameraStore } from "./cameraStore";
import { fitCamera } from "./fitCamera";
import { useDocumentStore } from "./documentStore";

const MINIMAP_ZOOMS = [0.1, 0.25, 0.5, 1, 2, 4];

/**
 * Canva's bottom bar — notes toggle, timer, zoom slider, grid view and
 * fullscreen live in one slim strip under the filmstrip.
 */
export function BottomBar({
  notesOpen,
  onToggleNotes,
  gridOpen,
  onToggleGrid,
  timerOpen,
  onToggleTimer,
  onShowShortcuts,
}: {
  notesOpen: boolean;
  onToggleNotes: () => void;
  gridOpen: boolean;
  onToggleGrid: () => void;
  timerOpen: boolean;
  onToggleTimer: () => void;
  onShowShortcuts: () => void;
}) {
  const doc = useDocumentStore((s) => s.doc);
  const camera = useCameraStore((s) => s.camera);
  const [zoomMenu, setZoomMenu] = useState(false);
  const zoomRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!zoomMenu) return;
    const close = (e: PointerEvent) => {
      if (!zoomRef.current?.contains(e.target as Node)) setZoomMenu(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [zoomMenu]);

  const setZoom = useCallback(
    (zoom: number) => {
      if (!doc) return;
      const z = Math.min(4, Math.max(0.1, zoom));
      const cx = camera.viewportWidth / 2;
      const cy = camera.viewportHeight / 2;
      useCameraStore.getState().zoomAtPoint({ x: cx, y: cy }, z / camera.zoom);
    },
    [camera, doc],
  );

  if (!doc) return null;
  const zoomPct = Math.round(camera.zoom * 100);

  const fit = () => {
    useCameraStore.setState({
      camera: fitCamera(camera.viewportWidth, camera.viewportHeight, doc.width, doc.height),
    });
  };

  const fullscreen = () => {
    if (document.fullscreenElement) void document.exitFullscreen();
    else void document.documentElement.requestFullscreen();
  };

  return (
    <div className="ed-bottombar">
      <div className="ed-bottombar-left">
        <button
          className={`ed-iconbtn ed-bottombtn${notesOpen ? " ed-on" : ""}`}
          type="button"
          onClick={onToggleNotes}
          title="Notes"
          aria-label="Notes"
        >
          <svg viewBox="0 0 16 16" width="15" height="15"><path d="M3 2.5h10v11H3z M5.5 5.5h5M5.5 8h5M5.5 10.5h3" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" /></svg>
          <span className="ed-bottombtn-label">Notes</span>
        </button>
        <button
          className={`ed-iconbtn ed-bottombtn${timerOpen ? " ed-on" : ""}`}
          type="button"
          onClick={onToggleTimer}
          title="Timer"
          aria-label="Timer"
        >
          <svg viewBox="0 0 16 16" width="15" height="15"><circle cx="8" cy="9" r="5.5" stroke="currentColor" strokeWidth="1.3" fill="none" /><path d="M8 6.5V9l1.8 1.8M6 2h4" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" /></svg>
          <span className="ed-bottombtn-label">Timer</span>
        </button>
      </div>

      <div className="ed-bottombar-right">
        <button className="ed-iconbtn" type="button" onClick={() => setZoom(camera.zoom / 1.2)} aria-label="Zoom out" title="Zoom out">
          <svg viewBox="0 0 16 16" width="14" height="14"><path d="M4 8h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
        <input
          className="ed-zoomslider"
          type="range"
          min={10}
          max={200}
          step={1}
          value={Math.min(200, Math.max(10, zoomPct))}
          onChange={(e) => setZoom(Number(e.target.value) / 100)}
          aria-label="Zoom"
        />
        <div className="ed-zoomwrap" ref={zoomRef}>
          <button className="ed-zoompct" type="button" onClick={() => setZoomMenu((v) => !v)} title="Zoom options">
            {zoomPct}%
          </button>
          {zoomMenu && (
            <div className="ed-zoommenu" role="menu">
              {MINIMAP_ZOOMS.map((z) => (
                <button key={z} type="button" onClick={() => { setZoom(z); setZoomMenu(false); }}>
                  {Math.round(z * 100)}%
                </button>
              ))}
              <button type="button" onClick={() => { fit(); setZoomMenu(false); }}>
                Fit to screen
              </button>
            </div>
          )}
        </div>
        <button className="ed-iconbtn" type="button" onClick={() => setZoom(camera.zoom * 1.2)} aria-label="Zoom in" title="Zoom in">
          <svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 4v8M4 8h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
        <span className="ed-sep" />
        <button
          className={`ed-iconbtn${gridOpen ? " ed-on" : ""}`}
          type="button"
          onClick={onToggleGrid}
          aria-label="Grid view"
          title="Grid view"
        >
          <svg viewBox="0 0 16 16" width="15" height="15"><path d="M2.5 2.5h4.5v4.5H2.5zM9 2.5h4.5v4.5H9zM2.5 9h4.5v4.5H2.5zM9 9h4.5v4.5H9z" stroke="currentColor" strokeWidth="1.3" fill="none" /></svg>
        </button>
        <button className="ed-iconbtn" type="button" onClick={fullscreen} aria-label="Fullscreen" title="Fullscreen">
          <svg viewBox="0 0 16 16" width="15" height="15"><path d="M2.5 6V2.5H6M10 2.5h3.5V6M13.5 10v3.5H10M6 13.5H2.5V10" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button className="ed-iconbtn" type="button" onClick={onShowShortcuts} aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)">
          <svg viewBox="0 0 16 16" width="15" height="15"><path d="M5.7 6a2.3 2.3 0 1 1 3.4 2c-.8.5-1.1.9-1.1 1.8v.4" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" /><circle cx="8" cy="12.6" r="0.9" fill="currentColor" /></svg>
        </button>
      </div>
    </div>
  );
}
