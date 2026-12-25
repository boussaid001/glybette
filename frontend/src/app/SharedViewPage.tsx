import { BootLoader } from "./BootLoader";
import { getTheme } from "./theme";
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
      <div className="boot-loader" data-theme={getTheme()} role="alert">
        <div className="boot-loader-error">
          <p>This link is not available — it may have been turned off by the owner.</p>
        </div>
      </div>
    );
  }
  if (!doc) {
    return (
<BootLoader message="Opening shared design…" />
    );
  }
  return <PublicPlayer doc={doc} />;
}
