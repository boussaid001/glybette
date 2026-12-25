import { useEffect, useRef, useState } from "react";
import { useCameraStore } from "./cameraStore";
import { fitCamera } from "./fitCamera";
import { useCanRedo, useCanUndo, useDocumentStore } from "./documentStore";
import { renameDocument } from "@core/document";

const SAVE_LABEL: Record<string, string> = {
  saved: "Saved",
  dirty: "Unsaved changes",
  saving: "Saving…",
  error: "Could not save — retrying",
};

export function Topbar({
  onExit,
  onPresent,
  onExportPng,
  onExportPdf,
}: {
  onExit: () => void;
  onPresent: () => void;
  onExportPng: () => void;
  onExportPdf: () => void;
}) {
  const doc = useDocumentStore((s) => s.doc);
  const saveState = useDocumentStore((s) => s.saveState);
  const mutate = useDocumentStore((s) => s.mutate);
  const undo = useDocumentStore((s) => s.undo);
  const redo = useDocumentStore((s) => s.redo);
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();
  const camera = useCameraStore((s) => s.camera);
  const [exportOpen, setExportOpen] = useState(false);
  const exportRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!exportOpen) return;
    const close = (e: PointerEvent) => {
      if (!exportRef.current?.contains(e.target as Node)) setExportOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [exportOpen]);

  if (!doc) return null;
  const zoomPct = Math.round(camera.zoom * 100);

  const zoomBy = (factor: number) => {
    useCameraStore.getState().zoomAtPoint(
      { x: camera.viewportWidth / 2, y: camera.viewportHeight / 2 },
      factor,
    );
  };

  const fit = () => {
    useCameraStore.setState({
      camera: fitCamera(camera.viewportWidth, camera.viewportHeight, doc.width, doc.height),
    });
  };

  return (
    <header className="ed-topbar">
      <div className="ed-topbar-left">
        <button className="ed-iconbtn" type="button" onClick={onExit} aria-label="Back to dashboard" title="Back to dashboard">
          <svg viewBox="0 0 16 16" width="16" height="16"><path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <input
          ref={titleRef}
          className="ed-title"
          value={doc.title}
          onChange={(e) => mutate((d) => renameDocument(d, e.target.value))}
          aria-label="Document title"
          spellCheck={false}
        />
        <span className={`ed-save ed-save-${saveState}`}>
          {saveState === "saved" && (
            <svg viewBox="0 0 14 14" width="11" height="11"><path d="m2.5 7.5 3 3 6-6" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          )}
          {SAVE_LABEL[saveState]}
        </span>
      </div>

      <div className="ed-topbar-center">
        <button className="ed-iconbtn" type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">
          <svg viewBox="0 0 16 16" width="15" height="15"><path d="M3 7h7a3.5 3.5 0 0 1 0 7H7M3 7l3-3M3 7l3 3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button className="ed-iconbtn" type="button" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
          <svg viewBox="0 0 16 16" width="15" height="15"><path d="M13 7H6a3.5 3.5 0 0 0 0 7h3m4-7-3-3m3 3-3 3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <span className="ed-sep" />
        <button className="ed-iconbtn" type="button" onClick={() => zoomBy(1 / 1.2)} aria-label="Zoom out" title="Zoom out">
          <svg viewBox="0 0 16 16" width="15" height="15"><path d="M4 8h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
        <button className="ed-zoompct" type="button" onClick={fit} title="Fit slide to screen">
          {zoomPct}%
        </button>
        <button className="ed-iconbtn" type="button" onClick={() => zoomBy(1.2)} aria-label="Zoom in" title="Zoom in">
          <svg viewBox="0 0 16 16" width="15" height="15"><path d="M8 4v8M4 8h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
        </button>
      </div>

      <div className="ed-topbar-right">
        <button className="ed-btn ed-btn-ghost" type="button" onClick={onPresent}>
          <svg viewBox="0 0 16 16" width="13" height="13"><path d="M4.5 3.5v9l8-4.5Z" fill="currentColor" /></svg>
          Present
        </button>
        <div className="ed-exportwrap" ref={exportRef}>
          <button className="ed-btn ed-btn-primary" type="button" onClick={() => setExportOpen((v) => !v)}>
            Export
            <svg viewBox="0 0 12 12" width="10" height="10"><path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {exportOpen && (
            <div className="ed-exportmenu" role="menu">
              <button type="button" onClick={() => { setExportOpen(false); onExportPng(); }}>
                <strong>PNG image</strong>
                <span>Current slide, full resolution</span>
              </button>
              <button type="button" onClick={() => { setExportOpen(false); onExportPdf(); }}>
                <strong>PDF document</strong>
                <span>Every page, print-ready</span>
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  );
}
