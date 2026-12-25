import { useState } from "react";
import { addPage, duplicatePage, movePage, removePage } from "@core/document";
import { useDocumentStore } from "./documentStore";
import { PagePreview } from "./PagePreview";

/**
 * Grid view — every page as a tile, drag to reorder, double-click to jump
 * back into editing. Canva's "see the whole deck at once" mode.
 */
export function GridView({ onClose }: { onClose: () => void }) {
  const doc = useDocumentStore((s) => s.doc);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const mutate = useDocumentStore((s) => s.mutate);
  const setActivePage = useDocumentStore((s) => s.setActivePage);
  const [dragId, setDragId] = useState<string | null>(null);
  const [overIndex, setOverIndex] = useState<number | null>(null);

  if (!doc) return null;

  const openPage = (pageId: string) => {
    setActivePage(pageId);
    onClose();
  };

  return (
    <div className="ed-gridview" role="dialog" aria-label="Grid view">
      <div className="ed-gridview-head">
        <h2>All pages <span className="ed-gridview-count">{doc.pages.length}</span></h2>
        <div className="ed-gridview-actions">
          <button
            type="button"
            className="ed-btn ed-btn-ghost"
            onClick={() => mutate((d) => addPage(d).doc)}
          >
            + Add page
          </button>
          <button type="button" className="ed-iconbtn" onClick={onClose} aria-label="Close grid view">
            <svg viewBox="0 0 12 12" width="12" height="12"><path d="m2 2 8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>
      </div>
      <div className="ed-gridview-grid">
        {doc.pages.map((page, index) => {
          const from = dragId ? doc.pages.findIndex((p) => p.id === dragId) : -1;
          const indicatorBefore = overIndex === index && dragId !== null && from !== index;
          return (
            <div
              key={page.id}
              className={`ed-gridtile${page.id === activePageId ? " ed-gridtile-active" : ""}${indicatorBefore ? " ed-gridtile-dropbefore" : ""}`}
              draggable
              onDragStart={(e) => {
                setDragId(page.id);
                e.dataTransfer.effectAllowed = "move";
              }}
              onDragEnd={() => { setDragId(null); setOverIndex(null); }}
              onDragOver={(e) => {
                e.preventDefault();
                if (dragId && dragId !== page.id) setOverIndex(index);
              }}
              onDrop={(e) => {
                e.preventDefault();
                if (dragId && dragId !== page.id) {
                  mutate((d) => movePage(d, dragId, index));
                }
                setDragId(null);
                setOverIndex(null);
              }}
            >
              <button
                type="button"
                className="ed-gridtile-canvas"
                onClick={() => setActivePage(page.id)}
                onDoubleClick={() => openPage(page.id)}
                aria-label={`Page ${index + 1}`}
              >
                <PagePreview page={page} width={320} docWidth={doc.width} docHeight={doc.height} />
              </button>
              <div className="ed-gridtile-meta">
                <span className="ed-gridtile-num">{index + 1}</span>
                <span className="ed-gridtile-actions">
                  <button
                    type="button"
                    onClick={() => mutate((d) => duplicatePage(d, page.id).doc)}
                    aria-label="Duplicate page"
                    title="Duplicate"
                  >
                    <svg viewBox="0 0 14 14" width="12" height="12"><path d="M4.5 4.5v8h8v-8zM9.5 4.5v-2h-8v8h2" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinejoin="round" /></svg>
                  </button>
                  <button
                    type="button"
                    disabled={doc.pages.length <= 1}
                    onClick={() => mutate((d) => removePage(d, page.id))}
                    aria-label="Delete page"
                    title="Delete"
                  >
                    <svg viewBox="0 0 14 14" width="12" height="12"><path d="M2.5 3.5h9M5.5 3.5v-1h3v1M4 3.5l.5 8h5l.5-8" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
                  </button>
                </span>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
