import { setPageNotes } from "@core/document";
import { useDocumentStore } from "./documentStore";

/** Per-slide presenter notes — a quiet strip under the canvas, Canva-style. */
export function NotesPanel() {
  const doc = useDocumentStore((s) => s.doc);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const mutate = useDocumentStore((s) => s.mutate);
  const page = doc?.pages.find((p) => p.id === activePageId);
  if (!page) return null;

  return (
    <div className="ed-notes">
      <textarea
        className="ed-notes-input"
        value={page.notes ?? ""}
        placeholder="Add notes for this slide — only you see them while presenting"
        onChange={(e) => mutate((d) => setPageNotes(d, page.id, e.target.value))}
        rows={2}
        aria-label="Slide notes"
      />
    </div>
  );
}
