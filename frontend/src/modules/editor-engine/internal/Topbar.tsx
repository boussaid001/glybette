import { useEffect, useRef, useState } from "react";
import { useCanRedo, useCanUndo, useDocumentStore } from "./documentStore";
import { renameDocument } from "@core/document";
import { FileMenu } from "./FileMenu";

const SAVE_LABEL: Record<string, string> = {
  saved: "Saved",
  dirty: "Unsaved changes",
  saving: "Saving…",
  error: "Could not save — retrying",
};

/**
 * Canva's top bar anatomy: left cluster (home, File, undo/redo), centered
 * title with save state, right cluster (Share, Present, Export).
 */
export function Topbar({
  onExit,
  onPresent,
  onPresentFullscreen,
  onExportPng,
  onExportPdf,
  onShare,
  onDelete,
  onDuplicate,
  onShowShortcuts,
}: {
  onExit: () => void;
  onPresent: () => void;
  onPresentFullscreen: () => void;
  onExportPng: () => void;
  onExportPdf: () => void;
  onShare: () => void;
  onDelete: () => void;
  onDuplicate: () => void;
  onShowShortcuts: () => void;
}) {
  const doc = useDocumentStore((s) => s.doc);
  const saveState = useDocumentStore((s) => s.saveState);
  const mutate = useDocumentStore((s) => s.mutate);
  const undo = useDocumentStore((s) => s.undo);
  const redo = useDocumentStore((s) => s.redo);
  const canUndo = useCanUndo();
  const canRedo = useCanRedo();
  const [menu, setMenu] = useState<"export" | "present" | null>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!menu) return;
    const close = (e: PointerEvent) => {
      if (!menuRef.current?.contains(e.target as Node)) setMenu(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [menu]);

  if (!doc) return null;

  return (
    <header className="ed-topbar">
      <div className="ed-topbar-left">
        <button className="ed-iconbtn" type="button" onClick={onExit} aria-label="Back to dashboard" title="Back to dashboard">
          <svg viewBox="0 0 16 16" width="16" height="16"><path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <FileMenu onDelete={onDelete} onDuplicate={onDuplicate} onShowShortcuts={onShowShortcuts} />
        <span className="ed-sep" />
        <button className="ed-iconbtn" type="button" onClick={undo} disabled={!canUndo} aria-label="Undo" title="Undo (Ctrl+Z)">
          <svg viewBox="0 0 16 16" width="15" height="15"><path d="M3 7h7a3.5 3.5 0 0 1 0 7H7M3 7l3-3M3 7l3 3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <button className="ed-iconbtn" type="button" onClick={redo} disabled={!canRedo} aria-label="Redo" title="Redo (Ctrl+Shift+Z)">
          <svg viewBox="0 0 16 16" width="15" height="15"><path d="M13 7H6a3.5 3.5 0 0 0 0 7h3m4-7-3-3m3 3-3 3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
      </div>

      <div className="ed-topbar-center">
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

      <div className="ed-topbar-right" ref={menuRef}>
        <button className="ed-btn ed-btn-ghost" type="button" onClick={onShare}>
          <svg viewBox="0 0 16 16" width="13" height="13"><circle cx="12" cy="3.5" r="2" stroke="currentColor" strokeWidth="1.4" fill="none" /><circle cx="4" cy="8" r="2" stroke="currentColor" strokeWidth="1.4" fill="none" /><circle cx="12" cy="12.5" r="2" stroke="currentColor" strokeWidth="1.4" fill="none" /><path d="m5.7 7 4.6-2.6M5.7 9l4.6 2.6" stroke="currentColor" strokeWidth="1.4" /></svg>
          Share
        </button>
        <div className="ed-splitbtn">
          <button className="ed-btn ed-btn-ghost ed-splitbtn-main" type="button" onClick={onPresent}>
            <svg viewBox="0 0 16 16" width="13" height="13"><path d="M4.5 3.5v9l8-4.5Z" fill="currentColor" /></svg>
            Present
          </button>
          <button
            className="ed-btn ed-btn-ghost ed-splitbtn-caret"
            type="button"
            onClick={() => setMenu(menu === "present" ? null : "present")}
            aria-label="Present options"
          >
            <svg viewBox="0 0 12 12" width="9" height="9"><path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {menu === "present" && (
            <div className="ed-exportmenu" role="menu">
              <button type="button" onClick={() => { setMenu(null); onPresent(); }}>
                <strong>Present</strong>
                <span>Fullscreen playback in this tab</span>
              </button>
              <button type="button" onClick={() => { setMenu(null); onPresentFullscreen(); }}>
                <strong>Present fullscreen</strong>
                <span>Browser fullscreen, arrow keys to navigate</span>
              </button>
            </div>
          )}
        </div>
        <div className="ed-exportwrap">
          <button className="ed-btn ed-btn-primary" type="button" onClick={() => setMenu(menu === "export" ? null : "export")}>
            Export
            <svg viewBox="0 0 12 12" width="10" height="10"><path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {menu === "export" && (
            <div className="ed-exportmenu" role="menu">
              <button type="button" onClick={() => { setMenu(null); onExportPng(); }}>
                <strong>PNG image</strong>
                <span>Current slide, full resolution</span>
              </button>
              <button type="button" onClick={() => { setMenu(null); onExportPdf(); }}>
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
