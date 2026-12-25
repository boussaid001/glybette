import { useEffect, useRef, useState } from "react";
import { resizeDocument } from "@core/document";
import { useDocumentStore } from "./documentStore";

const PRESETS: { label: string; width: number; height: number }[] = [
  { label: "Presentation 16:9", width: 1920, height: 1080 },
  { label: "Presentation 4:3", width: 1024, height: 768 },
  { label: "Mobile-first 9:16", width: 1080, height: 1920 },
  { label: "A4 portrait", width: 794, height: 1123 },
  { label: "Square post", width: 1080, height: 1080 },
];

/**
 * Canva's File menu — document-level actions: rename focus, save state,
 * resize, plus lifecycle actions injected from the composition root.
 */
export function FileMenu({
  onDelete,
  onDuplicate,
  onShowShortcuts,
  onShowVersions,
  onMilestone,
}: {
  onDelete: () => void;
  onDuplicate: () => void;
  onShowShortcuts: () => void;
  onShowVersions: () => void;
  onMilestone: () => void;
}) {
  const doc = useDocumentStore((s) => s.doc);
  const mutate = useDocumentStore((s) => s.mutate);
  const [open, setOpen] = useState(false);
  const [resizing, setResizing] = useState(false);
  const [customW, setCustomW] = useState("");
  const [customH, setCustomH] = useState("");
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) {
        setOpen(false);
        setResizing(false);
      }
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  if (!doc) return null;

  const applyResize = (width: number, height: number) => {
    if (width === doc.width && height === doc.height) return;
    mutate((d) => resizeDocument(d, width, height));
    setOpen(false);
    setResizing(false);
  };

  return (
    <div className="ed-filemenu" ref={ref}>
      <button className="ed-btn ed-btn-ghost ed-filebtn" type="button" onClick={() => setOpen((v) => !v)}>
        File
      </button>
      {open && (
        <div className="ed-filemenu-drop" role="menu">
          {!resizing ? (
            <>
              <button type="button" onClick={() => { setOpen(false); onDuplicate(); }}>
                <svg viewBox="0 0 14 14" width="13" height="13"><path d="M4.5 4.5v8h8v-8zM9.5 4.5v-2h-8v8h2" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinejoin="round" /></svg>
                Make a copy
              </button>
              <button type="button" onClick={() => setResizing(true)}>
                <svg viewBox="0 0 14 14" width="13" height="13"><path d="M2 5V2h3M12 9v3H9M2 2l4 4M12 12l-4-4" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                Resize…
                <span className="ed-filemenu-hint">{doc.width} × {doc.height}</span>
              </button>
              <button type="button" onClick={() => { setOpen(false); onShowVersions(); }}>
                <svg viewBox="0 0 14 14" width="13" height="13"><circle cx="7" cy="7" r="4.5" stroke="currentColor" strokeWidth="1.3" fill="none" /><path d="M7 4.5V7l2 1.5" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
                Version history
              </button>
              <button type="button" onClick={() => { setOpen(false); onMilestone(); }}>
                <svg viewBox="0 0 14 14" width="13" height="13"><path d="M3 2v10M3 2.5h7l-2 2.5 2 2.5H3" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                Save milestone
              </button>
              <button type="button" onClick={() => { setOpen(false); onShowShortcuts(); }}>
                <svg viewBox="0 0 14 14" width="13" height="13"><path d="M2 4.5h10M2 7h10M2 9.5h6" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /></svg>
                Keyboard shortcuts
                <span className="ed-filemenu-hint">?</span>
              </button>
              <div className="ed-filemenu-sep" />
              <button type="button" className="ed-filemenu-danger" onClick={() => { setOpen(false); onDelete(); }}>
                <svg viewBox="0 0 14 14" width="13" height="13"><path d="M2.5 3.5h9M5.5 3.5v-1h3v1M4 3.5l.5 8h5l.5-8" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                Move to trash
              </button>
            </>
          ) : (
            <div className="ed-resize">
              <div className="ed-resize-head">
                <button type="button" className="ed-iconbtn" onClick={() => setResizing(false)} aria-label="Back">
                  <svg viewBox="0 0 12 12" width="11" height="11"><path d="M7.5 2.5 4 6l3.5 3.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
                <strong>Resize design</strong>
              </div>
              {PRESETS.map((p) => (
                <button
                  key={p.label}
                  type="button"
                  className={p.width === doc.width && p.height === doc.height ? "ed-resize-current" : ""}
                  onClick={() => applyResize(p.width, p.height)}
                >
                  {p.label}
                  <span className="ed-filemenu-hint">{p.width} × {p.height}</span>
                </button>
              ))}
              <div className="ed-resize-custom">
                <div className="ed-resize-inputs">
                  <input
                    type="number"
                    placeholder="Width"
                    value={customW}
                    onChange={(e) => setCustomW(e.target.value)}
                    aria-label="Custom width"
                    min={1}
                    max={10000}
                  />
                  <span>×</span>
                  <input
                    type="number"
                    placeholder="Height"
                    value={customH}
                    onChange={(e) => setCustomH(e.target.value)}
                    aria-label="Custom height"
                    min={1}
                    max={10000}
                  />
                </div>
                <button
                  type="button"
                  className="ed-btn ed-btn-primary"
                  disabled={!Number(customW) || !Number(customH)}
                  onClick={() => applyResize(Number(customW), Number(customH))}
                >
                  Resize
                </button>
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
