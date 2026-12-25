import { useEffect } from "react";

const SHORTCUTS: { keys: string; action: string }[] = [
  { keys: "Ctrl Z", action: "Undo" },
  { keys: "Ctrl Shift Z", action: "Redo" },
  { keys: "Ctrl C / Ctrl V", action: "Copy / paste" },
  { keys: "Ctrl X", action: "Cut" },
  { keys: "Ctrl D", action: "Duplicate" },
  { keys: "Ctrl G", action: "Group selection" },
  { keys: "Ctrl Shift G", action: "Ungroup" },
  { keys: "Ctrl A", action: "Select all on slide" },
  { keys: "Delete / Backspace", action: "Delete selection" },
  { keys: "Arrow keys", action: "Nudge 1px (Shift = 10px)" },
  { keys: "Esc", action: "Deselect / close" },
  { keys: "Scroll", action: "Zoom in / out at cursor" },
  { keys: "Drag empty canvas", action: "Pan" },
  { keys: "Double-click text", action: "Edit text" },
  { keys: "Shift-click", action: "Add to selection" },
  { keys: "?", action: "This help" },
];

/** Keyboard-shortcut reference overlay — opened with `?`, closed with Esc. */
export function ShortcutsHelp({ onClose }: { onClose: () => void }) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  return (
    <div className="ed-modal-veil" onClick={onClose} role="presentation">
      <div className="ed-shortcuts" role="dialog" aria-label="Keyboard shortcuts" onClick={(e) => e.stopPropagation()}>
        <div className="ed-shortcuts-head">
          <h2>Keyboard shortcuts</h2>
          <button type="button" className="ed-iconbtn" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 12 12" width="12" height="12"><path d="m2 2 8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>
        <div className="ed-shortcuts-grid">
          {SHORTCUTS.map((s) => (
            <div className="ed-shortcut-row" key={s.keys}>
              <span className="ed-shortcut-action">{s.action}</span>
              <kbd className="ed-shortcut-keys">{s.keys}</kbd>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
