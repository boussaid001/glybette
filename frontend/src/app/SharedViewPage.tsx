import { useEffect, useState } from "react";
import { useParams } from "react-router-dom";
import { parsePayload } from "@core/document";
import type { PresentationDocument } from "@core/document";
import { getSharedDocument } from "./api";
import { PublicPlayer } from "@modules/editor-engine";
import "@modules/editor-engine/internal/editor.css";

/**
 * Public share-link view — no auth, no chrome, just the deck playing
 * read-only with keyboard/click navigation. The token in the URL is the
 * capability; the backend resolves it without a session.
 */
export default function SharedViewPage() {
  const { token } = useParams<{ token: string }>();
  const [doc, setDoc] = useState<PresentationDocument | null>(null);
  const [error, setError] = useState(false);

  useEffect(() => {
    let alive = true;
    if (!token) return;
    (async () => {
      try {
        const record = await getSharedDocument(token);
        if (!alive) return;
        setDoc(parsePayload(record.id, record.title, record.data, record.width, record.height));
      } catch {
        if (alive) setError(true);
      }
    })();
    return () => {
      alive = false;
    };
  }, [token]);

  useEffect(() => {
    if (doc) document.title = `${doc.title} — Glybette`;
  }, [doc]);

  if (error || !token) {
    return (
      <div className="ed-boot" role="alert">
        <div className="ed-boot-error">
          <p>This link is not available — it may have been turned off by the owner.</p>
        </div>
      </div>
    );
  }
  if (!doc) {
    return (
      <div className="ed-boot" role="status">
        <img src="/brand/glybette-app-icon.png" alt="" width="46" height="46" />
        <span className="ed-boot-ring" aria-hidden="true" />
        <p>Opening shared design…</p>
      </div>
    );
  }
  return <PublicPlayer doc={doc} />;
}
