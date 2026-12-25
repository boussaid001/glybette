import { addPage, duplicatePage, removePage } from "@core/document";
import { useDocumentStore } from "./documentStore";
import { PagePreview } from "./PagePreview";
import { PageTimingMenu } from "./PageTimingMenu";

const THUMB_W = 118;

/**
 * The page filmstrip — Canva's bottom timeline. Thumbnails render the real
 * page content; the active page is ringed; hover exposes duplicate/delete.
 */
export function Filmstrip() {
  const doc = useDocumentStore((s) => s.doc);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const setActivePage = useDocumentStore((s) => s.setActivePage);
  const mutate = useDocumentStore((s) => s.mutate);

  if (!doc) return null;

  const addBlank = () => {
    // addPage already inserts — insertPage again would duplicate it
    const { doc: next, page } = addPage(doc, activePageId ?? undefined);
    mutate(() => next);
    setActivePage(page.id);
  };

  const duplicate = (pageId: string) => {
    // the op is pure — compute the copy's id up front, then apply
    const { doc: next, page } = duplicatePage(doc, pageId);
    mutate(() => next);
    setActivePage(page.id);
  };

  const remove = (pageId: string) => {
    const index = doc.pages.findIndex((p) => p.id === pageId);
    mutate((d) => removePage(d, pageId));
    if (pageId === activePageId) {
      const remaining = doc.pages.filter((p) => p.id !== pageId);
      const next = remaining[Math.max(0, index - 1)] ?? remaining[0];
      if (next) setActivePage(next.id);
    }
  };

  return (
    <footer className="ed-filmstrip" aria-label="Pages">
      <div className="ed-strip">
        {doc.pages.map((page, i) => (
          <div
            key={page.id}
            className={`ed-thumb ${page.id === activePageId ? "is-active" : ""}`}
          >
            <button
              type="button"
              className="ed-thumb-btn"
              onClick={() => setActivePage(page.id)}
              aria-label={`Go to page ${i + 1}`}
              aria-current={page.id === activePageId}
            >
              <PagePreview page={page} width={THUMB_W} docWidth={doc.width} docHeight={doc.height} />
            </button>
            <span className="ed-thumb-num">{i + 1}</span>
            <PageTimingMenu page={page} />
            <span className="ed-thumb-actions">
              <button type="button" onClick={() => duplicate(page.id)} aria-label="Duplicate page" title="Duplicate page">
                <svg viewBox="0 0 14 14" width="11" height="11"><rect x="4.5" y="4.5" width="8" height="8" rx="1.5" stroke="currentColor" fill="none" strokeWidth="1.3" /><path d="M9.5 4.5v-2a1.5 1.5 0 0 0-1.5-1.5H3A1.5 1.5 0 0 0 1.5 2.5v5A1.5 1.5 0 0 0 3 9h1.5" stroke="currentColor" fill="none" strokeWidth="1.3" /></svg>
              </button>
              {doc.pages.length > 1 && (
                <button type="button" onClick={() => remove(page.id)} aria-label="Delete page" title="Delete page">
                  <svg viewBox="0 0 14 14" width="11" height="11"><path d="M3 4h8M5.5 4V2.8h3V4M4 4l.7 8a1 1 0 0 0 1 .9h2.6a1 1 0 0 0 1-.9L10 4" stroke="currentColor" fill="none" strokeWidth="1.2" strokeLinecap="round" strokeLinejoin="round" /></svg>
                </button>
              )}
            </span>
          </div>
        ))}
        <button type="button" className="ed-thumb-add" onClick={addBlank} aria-label="Add page" title="Add page">
          <svg viewBox="0 0 16 16" width="18" height="18"><path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
        </button>
      </div>
    </footer>
  );
}
