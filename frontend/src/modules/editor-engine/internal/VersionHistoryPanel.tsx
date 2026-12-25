import { useEffect, useState } from "react";
import { parsePayload } from "@core/document";
import { useDocumentStore } from "./documentStore";
import type { VersionsApi, VersionMeta } from "./commentsTypes";

/**
 * Version history — snapshots with timestamps, one-click restore. Restoring
 * writes the old payload through the normal save path, so the pre-restore
 * state itself survives as a snapshot. Non-destructive by construction.
 */
export function VersionHistoryPanel({
  api,
  documentId,
  onRestored,
  onClose,
}: {
  api: VersionsApi;
  documentId: string;
  onRestored: (data: string) => void;
  onClose: () => void;
}) {
  const [versions, setVersions] = useState<VersionMeta[] | null>(null);
  const [restoring, setRestoring] = useState<string | null>(null);
  const doc = useDocumentStore((s) => s.doc);

  useEffect(() => {
    let alive = true;
    void api.list(documentId).then((list) => {
      if (alive) setVersions(list);
    }).catch(() => {
      if (alive) setVersions([]);
    });
    return () => {
      alive = false;
    };
  }, [api, documentId]);

  const restore = async (versionId: string) => {
    if (restoring) return;
    setRestoring(versionId);
    try {
      const data = await api.restore(documentId, versionId);
      // validate before handing over — a corrupt snapshot must never reach the canvas
      if (doc) parsePayload(doc.id, doc.title, data);
      onRestored(data);
    } finally {
      setRestoring(null);
    }
  };

  return (
    <div className="ed-overlay" onClick={onClose} role="presentation">
      <div className="ed-versions" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Version history">
        <div className="ed-comments-head">
          <h4>Version history</h4>
          <button type="button" className="ed-iconbtn" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="ed-versions-list">
          {!versions && <p className="ed-panel-hint">Loading…</p>}
          {versions?.length === 0 && (
            <p className="ed-panel-hint">No snapshots yet — they appear automatically as you edit, or hit “Milestone” in the File menu to pin one.</p>
          )}
          {versions?.map((v) => (
            <div key={v.id} className="ed-versionrow">
              <div className="ed-versionrow-info">
                <strong>{v.label || new Date(v.createdAt).toLocaleString()}</strong>
                <span>{v.pages} page{v.pages === 1 ? "" : "s"}{v.label ? ` · ${new Date(v.createdAt).toLocaleString()}` : ""}</span>
              </div>
              <button
                type="button"
                className="ed-btnghost"
                disabled={restoring !== null}
                onClick={() => void restore(v.id)}
              >
                {restoring === v.id ? "Restoring…" : "Restore"}
              </button>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
