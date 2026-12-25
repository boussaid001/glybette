import { useEffect, useState } from "react";
import { insertPage, parsePayload } from "@core/document";
import type { SlidePage } from "@core/document";
import { newId } from "@core/document";
import { useDocumentStore } from "./documentStore";
import { PagePreview } from "./PagePreview";

export type ProjectsApi = {
  listDocuments: () => Promise<{ id: string; title: string; updatedAt: string }[]>;
  getDocument: (id: string) => Promise<{ id: string; title: string; data: string }>;
};

/**
 * Projects panel — browse your other decks without leaving the editor and
 * pull any page into the current one. Pages are deep-copied with fresh ids
 * so edits never entangle two documents.
 */
export function ProjectsPanel({ api, currentDocumentId }: { api: ProjectsApi; currentDocumentId: string | null }) {
  const [docs, setDocs] = useState<{ id: string; title: string; updatedAt: string }[] | null>(null);
  const [openDoc, setOpenDoc] = useState<{ id: string; title: string; pages: SlidePage[]; width: number; height: number } | null>(null);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    let alive = true;
    void api.listDocuments().then((list) => {
      if (alive) setDocs(list.filter((d) => d.id !== currentDocumentId));
    }).catch(() => {
      if (alive) setDocs([]);
    });
    return () => {
      alive = false;
    };
  }, [api, currentDocumentId]);

  const openProject = async (id: string) => {
    setLoading(true);
    try {
      const full = await api.getDocument(id);
      const payload = parsePayload(full.id, full.title, full.data);
      setOpenDoc({ id: full.id, title: full.title, pages: [...payload.pages], width: payload.width, height: payload.height });
    } finally {
      setLoading(false);
    }
  };

  const insertThePage = (page: SlidePage) => {
    const { activePageId, mutate, setActivePage } = useDocumentStore.getState();
    // deep copy with fresh ids — the copy must never share identity with the source
    const copy: SlidePage = {
      ...page,
      id: newId(),
      elements: page.elements.map((el) => ({ ...el, id: newId() })),
    };
    mutate((d) => insertPage(d, copy, activePageId ?? undefined));
    setActivePage(copy.id);
  };

  if (openDoc) {
    return (
      <div className="ed-panel-list">
        <button type="button" className="ed-panel-back" onClick={() => setOpenDoc(null)}>
          ← All projects
        </button>
        <p className="ed-panel-subhead">{openDoc.title}</p>
        <p className="ed-panel-hint">Click a page to copy it into this deck.</p>
        {openDoc.pages.map((page, i) => (
          <button key={page.id} type="button" className="ed-template" onClick={() => insertThePage(page)}>
            <span className="ed-template-art">
              <PagePreview page={page} width={188} docWidth={openDoc.width} docHeight={openDoc.height} />
            </span>
            <span className="ed-template-name">Page {i + 1}</span>
          </button>
        ))}
      </div>
    );
  }

  return (
    <div className="ed-panel-list">
      <p className="ed-panel-hint">Your other designs — open one to copy its pages here.</p>
      {loading && <p className="ed-panel-hint">Loading…</p>}
      {docs?.length === 0 && <p className="ed-panel-hint">No other projects yet.</p>}
      {docs?.map((d) => (
        <button key={d.id} type="button" className="ed-projectrow" onClick={() => void openProject(d.id)}>
          <span className="ed-projectrow-icon">
            <svg viewBox="0 0 16 16" width="14" height="14"><rect x="2" y="2.5" width="12" height="9" rx="1.5" stroke="currentColor" fill="none" strokeWidth="1.3" /><path d="M2 6h12" stroke="currentColor" strokeWidth="1.1" /></svg>
          </span>
          <span className="ed-projectrow-title">{d.title || "Untitled"}</span>
          <span className="ed-projectrow-date">{new Date(d.updatedAt).toLocaleDateString()}</span>
        </button>
      ))}
    </div>
  );
}
