import { useEffect, useRef, useState } from "react";
import { useCanRedo, useCanUndo, useDocumentStore } from "./documentStore";
import { renameDocument } from "@core/document";
import { FileMenu } from "./FileMenu";
import { useCollabStore } from "./collabStore";
import type { EditMode } from "./collabStore";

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
  onOpenExport,
  onShowVersions,
  onMilestone,
  onToggleComments,
  onShare,
  onDelete,
  onDuplicate,
  onShowShortcuts,
}: {
  onExit: () => void;
  onPresent: () => void;
  onPresentFullscreen: () => void;
  onOpenExport: () => void;
  onShowVersions: () => void;
  onMilestone: () => void;
  onToggleComments: () => void;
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
  const [menu, setMenu] = useState<"export" | "present" | "mode" | null>(null);
  const collabRole = useCollabStore((s) => s.role);
  const editMode = useCollabStore((s) => s.mode);
  const setEditMode = useCollabStore((s) => s.setMode);
  // viewers are locked into view mode; editors/owners get all three lenses
  const forcedViewer = collabRole === "viewer";
  const effectiveMode: EditMode = forcedViewer ? "view" : editMode;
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
    <header className="ed-topbar" ref={menuRef}>
      <div className="ed-topbar-left">
        <button className="ed-iconbtn" type="button" onClick={onExit} aria-label="Back to dashboard" title="Back to dashboard">
          <svg viewBox="0 0 16 16" width="16" height="16"><path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
        <FileMenu onDelete={onDelete} onDuplicate={onDuplicate} onShowShortcuts={onShowShortcuts} onShowVersions={onShowVersions}
          onMilestone={onMilestone} />
        <span className="ed-sep" />
        <div className="ed-mode">
          <button
            className="ed-btn ed-btn-ghost ed-mode-trigger"
            type="button"
            onClick={() => setMenu(menu === "mode" ? null : "mode")}
            aria-label="Editing mode"
            disabled={forcedViewer}
          >
            {effectiveMode === "edit" && (
              <svg viewBox="0 0 16 16" width="13" height="13"><path d="M11.2 2.3a1.8 1.8 0 0 1 2.5 2.5l-8.4 8.4-3.4.9.9-3.4Z" stroke="currentColor" fill="none" strokeWidth="1.4" strokeLinejoin="round" /></svg>
            )}
            {effectiveMode === "comment" && (
              <svg viewBox="0 0 16 16" width="13" height="13"><path d="M2.5 3.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7l-3.5 3v-3h-1a2 2 0 0 1-2-2v-3Z" stroke="currentColor" fill="none" strokeWidth="1.3" transform="translate(0.5 0.5)" /></svg>
            )}
            {effectiveMode === "view" && (
              <svg viewBox="0 0 16 16" width="13" height="13"><path d="M1.5 8s2.5-4.5 6.5-4.5S14.5 8 14.5 8 12 12.5 8 12.5 1.5 8 1.5 8Z" stroke="currentColor" fill="none" strokeWidth="1.3" /><circle cx="8" cy="8" r="2" stroke="currentColor" fill="none" strokeWidth="1.3" /></svg>
            )}
            {effectiveMode === "edit" ? "Editing" : effectiveMode === "comment" ? "Commenting" : "Viewing"}
            <svg viewBox="0 0 12 12" width="9" height="9"><path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          {menu === "mode" && !forcedViewer && (
            <div className="ed-exportmenu ed-modemenu" role="menu">
              <button type="button" className={effectiveMode === "edit" ? "is-active" : ""} onClick={() => { setEditMode("edit"); setMenu(null); }}>
                <strong>Editing</strong>
                <span>Make changes to this design</span>
              </button>
              <button type="button" className={effectiveMode === "comment" ? "is-active" : ""} onClick={() => { setEditMode("comment"); setMenu(null); }}>
                <strong>Commenting</strong>
                <span>Add comments without editing</span>
              </button>
              <button type="button" className={effectiveMode === "view" ? "is-active" : ""} onClick={() => { setEditMode("view"); setMenu(null); }}>
                <strong>Viewing</strong>
                <span>Read-only — watch without touching</span>
              </button>
            </div>
          )}
        </div>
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

      <div className="ed-topbar-right">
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
        <button
          className="ed-btn ed-btn-ghost"
          type="button"
          onClick={onToggleComments}
          title="Comments (C)"
          aria-label="Comments"
        >
          <svg viewBox="0 0 16 16" width="13" height="13"><path d="M2.5 3.5a2 2 0 0 1 2-2h7a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2H7l-3.5 3v-3h-1a2 2 0 0 1-2-2v-3Z" stroke="currentColor" fill="none" strokeWidth="1.3" strokeLinejoin="round" transform="translate(0.5 0.5)" /></svg>
        </button>
        <button className="ed-btn ed-btn-primary" type="button" onClick={onOpenExport}>
          Export
        </button>
      </div>
    </header>
  );
}
