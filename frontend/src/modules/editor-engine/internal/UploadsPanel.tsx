import { useCallback, useEffect, useRef, useState } from "react";
import { addElement, newId } from "@core/document";
import { useDocumentStore } from "./documentStore";

export type UploadItem = {
  id: string;
  filename: string;
  mime: string;
  url: string;
};

/** Injected by the composition root — the module never imports app/api. */
export interface UploadsApi {
  list: () => Promise<UploadItem[]>;
  upload: (file: File) => Promise<UploadItem>;
  remove: (id: string) => Promise<void>;
}

function insertImage(item: UploadItem, naturalWidth: number, naturalHeight: number) {
  const { doc, activePageId, mutate, select } = useDocumentStore.getState();
  const pageId = activePageId ?? doc?.pages[0]?.id;
  if (!doc || !pageId) return;
  // fit inside 60% of the slide, preserving aspect — small images upscale
  // to a usable size (capped at 4x so pixels stay tolerable)
  const maxW = doc.width * 0.6;
  const maxH = doc.height * 0.6;
  const scale = Math.min(maxW / naturalWidth, maxH / naturalHeight, 4);
  const width = Math.round(naturalWidth * scale);
  const height = Math.round(naturalHeight * scale);
  const el = {
    id: newId(), type: "image" as const,
    x: Math.round((doc.width - width) / 2), y: Math.round((doc.height - height) / 2),
    width, height, rotation: 0, opacity: 1,
    src: item.url, fit: "cover" as const,
  };
  mutate((d) => addElement(d, pageId, el));
  select(el.id);
}

/**
 * Canva's Uploads panel — drag-and-drop or browse, grid of the user's
 * media, click inserts onto the slide at natural aspect.
 */
export function UploadsPanel({ api }: { api: UploadsApi }) {
  const [items, setItems] = useState<UploadItem[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileRef = useRef<HTMLInputElement>(null);

  const refresh = useCallback(() => {
    api.list().then(setItems).catch(() => setItems([]));
  }, [api]);

  useEffect(() => {
    let alive = true;
    api.list().then((list) => { if (alive) setItems(list); }).catch(() => { if (alive) setItems([]); });
    return () => { alive = false; };
  }, [api]);

  const doUpload = async (file: File) => {
    setBusy(true);
    setError(null);
    try {
      await api.upload(file);
      refresh();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Upload failed");
    } finally {
      setBusy(false);
    }
  };

  const pick = (item: UploadItem) => {
    // measure natural size, then insert at aspect
    const img = new window.Image();
    img.onload = () => insertImage(item, img.naturalWidth, img.naturalHeight);
    img.onerror = () => insertImage(item, 800, 600);
    img.src = item.url;
  };

  return (
    <div
      className={`ed-panel-list ed-uploads${dragOver ? " is-over" : ""}`}
      onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files?.[0];
        if (file) void doUpload(file);
      }}
    >
      <input
        ref={fileRef}
        type="file"
        accept="image/jpeg,image/png,image/webp,image/gif,image/svg+xml"
        hidden
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void doUpload(file);
          e.target.value = "";
        }}
      />
      <button
        type="button"
        className="ed-upload-btn"
        onClick={() => fileRef.current?.click()}
        disabled={busy}
      >
        {busy ? (
          <span className="ed-upload-spinner" aria-hidden="true" />
        ) : (
          <svg viewBox="0 0 20 20" width="15" height="15"><path d="M10 13.5v-8m0 0-3 3m3-3 3 3M4 15.5h12" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        )}
        {busy ? "Uploading…" : "Upload an image"}
      </button>
      {error && <p className="ed-upload-error" role="alert">{error}</p>}

      {items === null ? (
        <p className="ed-panel-hint">Loading your uploads…</p>
      ) : items.length === 0 ? (
        <div className="ed-upload-empty">
          <svg viewBox="0 0 32 32" width="30" height="30" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round">
            <rect x="4" y="7" width="24" height="18" rx="3" />
            <circle cx="11.5" cy="13.5" r="2" />
            <path d="m7 23 6.5-6 4.5 4 4-3.5 3 2.5" />
          </svg>
          <p>Drag images here<br /><span>JPG, PNG, WebP, GIF, SVG</span></p>
        </div>
      ) : (
        <div className="ed-upload-grid">
          {items.map((item) => (
            <div key={item.id} className="ed-upload-cell">
              <button type="button" onClick={() => pick(item)} aria-label={`Insert ${item.filename}`}>
                <img src={item.url} alt={item.filename} loading="lazy" />
              </button>
              <button
                type="button"
                className="ed-upload-delete"
                aria-label="Delete upload"
                title="Delete"
                onClick={() => void api.remove(item.id).then(refresh)}
              >
                <svg viewBox="0 0 12 12" width="10" height="10"><path d="m2.5 2.5 7 7m0-7-7 7" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
