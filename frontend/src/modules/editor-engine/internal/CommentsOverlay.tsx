import { useState } from "react";
import { useCameraStore } from "./cameraStore";
import { useDocumentStore } from "./documentStore";
import { useCommentsStore } from "./commentsStore";
import type { CommentsApi } from "./commentsTypes";

/**
 * Comment pins floating over the canvas + the compose box for a fresh pin.
 * Positions live in page units and project through the camera like elements.
 */
export function CommentsOverlay({
  api,
  documentId,
}: {
  api: CommentsApi;
  documentId: string;
}) {
  const camera = useCameraStore((s) => s.camera);
  const doc = useDocumentStore((s) => s.doc);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const comments = useCommentsStore((s) => s.comments);
  const draftPin = useCommentsStore((s) => s.draftPin);
  const setDraftPin = useCommentsStore((s) => s.setDraftPin);
  const add = useCommentsStore((s) => s.add);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);

  if (!doc || !activePageId) return null;

  const toScreen = (x: number, y: number) => ({
    left: (x - camera.centerX) * camera.zoom + camera.viewportWidth / 2,
    top: (y - camera.centerY) * camera.zoom + camera.viewportHeight / 2,
  });

  const pins = comments.filter((c) => c.pageId === activePageId && !c.resolved);

  const submit = async () => {
    if (!draft.trim() || !draftPin || busy) return;
    setBusy(true);
    try {
      await add(api, documentId, { pageId: activePageId, body: draft.trim(), x: draftPin.x, y: draftPin.y });
      setDraft("");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="ed-comments-overlay" aria-hidden={pins.length === 0 && !draftPin}>
      {pins.map((c, i) => {
        const pos = toScreen(c.x, c.y);
        return (
          <span
            key={c.id}
            className="ed-comment-pin"
            style={{ left: pos.left, top: pos.top }}
            title={`${c.authorName}: ${c.body}`}
          >
            {i + 1}
          </span>
        );
      })}
      {draftPin && (
        <div className="ed-comment-compose" style={toScreen(draftPin.x, draftPin.y)}>
          <textarea
            autoFocus
            placeholder="Add a comment…"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) void submit();
              if (e.key === "Escape") setDraftPin(null);
            }}
            rows={3}
          />
          <div className="ed-comment-compose-actions">
            <button type="button" className="ed-btnghost" onClick={() => setDraftPin(null)}>
              Cancel
            </button>
            <button type="button" className="ed-btnprimary" disabled={!draft.trim() || busy} onClick={() => void submit()}>
              Comment
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
