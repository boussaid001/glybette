import { useCommentsStore } from "./commentsStore";
import { useDocumentStore } from "./documentStore";
import type { CommentsApi } from "./commentsTypes";

function initials(name: string): string {
  return name.split(/\s+/).map((w) => w[0] ?? "").join("").slice(0, 2).toUpperCase() || "?";
}

function timeAgo(iso: string): string {
  const mins = Math.floor((Date.now() - new Date(iso).getTime()) / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  return `${Math.floor(hours / 24)}d ago`;
}

/** The threads panel — comments on the current page, resolve/reopen/delete. */
export function CommentsPanel({
  api,
  documentId,
  onClose,
}: {
  api: CommentsApi;
  documentId: string;
  onClose: () => void;
}) {
  const comments = useCommentsStore((s) => s.comments);
  const resolve = useCommentsStore((s) => s.resolve);
  const remove = useCommentsStore((s) => s.remove);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const doc = useDocumentStore((s) => s.doc);

  if (!doc) return null;
  const pageIndex = doc.pages.findIndex((p) => p.id === activePageId);
  const threads = comments.filter((c) => c.pageId === activePageId);
  const open = threads.filter((c) => !c.resolved);
  const resolved = threads.filter((c) => c.resolved);

  return (
    <aside className="ed-comments-panel" aria-label="Comments">
      <div className="ed-comments-head">
        <h4>Comments {pageIndex >= 0 && <span className="ed-comments-page">· page {pageIndex + 1}</span>}</h4>
        <button type="button" className="ed-iconbtn" onClick={onClose} aria-label="Close comments">×</button>
      </div>
      <div className="ed-comments-list">
        {threads.length === 0 && (
          <p className="ed-panel-hint">No comments on this page. Press <strong>C</strong> or the comment button, then click the canvas to drop a pin.</p>
        )}
        {open.map((c) => (
          <div key={c.id} className="ed-comment-thread">
            <span className="ed-comment-avatar">{initials(c.authorName)}</span>
            <div className="ed-comment-body">
              <div className="ed-comment-meta">
                <strong>{c.authorName}</strong>
                <span>{timeAgo(c.createdAt)}</span>
              </div>
              <p>{c.body}</p>
              <div className="ed-comment-actions">
                <button type="button" onClick={() => void resolve(api, documentId, c.id, true)}>Resolve</button>
                <button type="button" onClick={() => void remove(api, documentId, c.id)}>Delete</button>
              </div>
            </div>
          </div>
        ))}
        {resolved.length > 0 && (
          <>
            <p className="ed-panel-subhead">Resolved</p>
            {resolved.map((c) => (
              <div key={c.id} className="ed-comment-thread ed-comment-resolved">
                <span className="ed-comment-avatar">{initials(c.authorName)}</span>
                <div className="ed-comment-body">
                  <div className="ed-comment-meta">
                    <strong>{c.authorName}</strong>
                    <span>{timeAgo(c.createdAt)}</span>
                  </div>
                  <p>{c.body}</p>
                  <div className="ed-comment-actions">
                    <button type="button" onClick={() => void resolve(api, documentId, c.id, false)}>Reopen</button>
                    <button type="button" onClick={() => void remove(api, documentId, c.id)}>Delete</button>
                  </div>
                </div>
              </div>
            ))}
          </>
        )}
      </div>
    </aside>
  );
}
