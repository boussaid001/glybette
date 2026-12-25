import { useEffect, useRef, useState } from "react";
import { addElement, newId, updateElements } from "@core/document";
import type { ImageElement } from "@core/document";
import { FONT_CATALOG } from "@core/document/fonts";
import { useDocumentStore } from "./documentStore";
import type { UploadsApi } from "./UploadsPanel";
export type BrandKit = {
  colors: string[];
  displayFont: string;
  bodyFont: string;
  logoUploadIds: string[];
};

/**
 * Brand kit panel — the user's palette, font pairing and logos. Swatches
 * apply to the current selection in one click; the kit persists server-side
 * so every deck starts from the same identity.
 */
export function BrandPanel({
  api,
  uploadsApi,
}: {
  api: { getBrandKit: () => Promise<BrandKit>; putBrandKit: (kit: BrandKit) => Promise<BrandKit> };
  uploadsApi: UploadsApi;
}) {
  const [kit, setKit] = useState<BrandKit | null>(null);
  const saveTimer = useRef(0);

  useEffect(() => {
    let alive = true;
    void api.getBrandKit().then((k) => {
      if (alive) setKit(k);
    }).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [api]);

  const persist = (next: BrandKit) => {
    setKit(next);
    window.clearTimeout(saveTimer.current);
    saveTimer.current = window.setTimeout(() => {
      void api.putBrandKit(next).catch(() => undefined);
    }, 600);
  };

  if (!kit) return <div className="ed-panel-list"><p className="ed-panel-hint">Loading brand kit…</p></div>;

  const applyColor = (color: string) => {
    const { doc, activePageId, selectedIds, mutate } = useDocumentStore.getState();
    if (!doc || !activePageId || selectedIds.length === 0) return;
    const page = doc.pages.find((p) => p.id === activePageId);
    const selected = page?.elements.filter((e) => selectedIds.includes(e.id)) ?? [];
    // apply by element type — text color, shape fill, line/icon stroke
    for (const el of selected) {
      if (el.type === "text") mutate((d) => updateElements(d, activePageId, [el.id], { color }));
      else if (el.type === "shape") mutate((d) => updateElements(d, activePageId, [el.id], { fill: color }));
      else if (el.type === "line") mutate((d) => updateElements(d, activePageId, [el.id], { stroke: color }));
      else if (el.type === "icon") mutate((d) => updateElements(d, activePageId, [el.id], { color }));
    }
  };

  const insertLogo = async (url: string) => {
    const { doc, activePageId, mutate, select } = useDocumentStore.getState();
    const pageId = activePageId ?? doc?.pages[0]?.id;
    if (!doc || !pageId) return;
    const width = 320;
    const el: ImageElement = {
      id: newId(), type: "image",
      x: doc.width - width - 80, y: 60,
      width, height: width * 0.4, rotation: 0, opacity: 1,
      src: url, fit: "contain",
    };
    mutate((d) => addElement(d, pageId, el));
    select(el.id);
  };

  const removeColor = (color: string) =>
    persist({ ...kit, colors: kit.colors.filter((c) => c !== color) });

  return (
    <div className="ed-panel-list">
      <p className="ed-panel-hint">Your brand identity. Click a swatch to apply it to the selection.</p>

      <p className="ed-panel-subhead">Colors</p>
      <div className="ed-brandcolors">
        {kit.colors.map((color) => (
          <span key={color} className="ed-brandcolor-wrap">
            <button
              type="button"
              className="ed-brandcolor"
              style={{ background: color }}
              onClick={() => applyColor(color)}
              title={`Apply ${color}`}
              aria-label={`Apply ${color}`}
            />
            <button
              type="button"
              className="ed-brandcolor-x"
              onClick={() => removeColor(color)}
              aria-label={`Remove ${color}`}
            >
              ×
            </button>
          </span>
        ))}
        {kit.colors.length < 24 && (
          <label className="ed-brandcolor-add" title="Add color">
            +
            <input
              type="color"
              value="#a3c400"
              onChange={(e) => persist({ ...kit, colors: [...kit.colors, e.target.value] })}
              aria-label="Add brand color"
            />
          </label>
        )}
      </div>

      <p className="ed-panel-subhead">Fonts</p>
      <label className="ed-brandfont">
        <span>Display</span>
        <select
          value={kit.displayFont}
          onChange={(e) => persist({ ...kit, displayFont: e.target.value })}
          aria-label="Display font"
        >
          <option value="">Choose…</option>
          {FONT_CATALOG.map((f) => (
            <option key={f.family} value={f.family}>{f.family}</option>
          ))}
        </select>
      </label>
      <label className="ed-brandfont">
        <span>Body</span>
        <select
          value={kit.bodyFont}
          onChange={(e) => persist({ ...kit, bodyFont: e.target.value })}
          aria-label="Body font"
        >
          <option value="">Choose…</option>
          {FONT_CATALOG.map((f) => (
            <option key={f.family} value={f.family}>{f.family}</option>
          ))}
        </select>
      </label>

      <p className="ed-panel-subhead">Logos</p>
      <LogoPicker kit={kit} uploadsApi={uploadsApi} onChange={(ids) => persist({ ...kit, logoUploadIds: ids })} onInsert={(_id, url) => void insertLogo(url)} />
    </div>
  );
}

function LogoPicker({
  kit,
  uploadsApi,
  onChange,
  onInsert,
}: {
  kit: BrandKit;
  uploadsApi: UploadsApi;
  onChange: (ids: string[]) => void;
  onInsert: (id: string, url: string) => void;
}) {
  const [uploads, setUploads] = useState<{ id: string; url: string; filename: string }[]>([]);
  useEffect(() => {
    let alive = true;
    void uploadsApi.list().then((list) => {
      if (alive) setUploads(list);
    }).catch(() => undefined);
    return () => {
      alive = false;
    };
  }, [uploadsApi]);

  const logos = kit.logoUploadIds
    .map((id) => uploads.find((u) => u.id === id))
    .filter((u): u is { id: string; url: string; filename: string } => Boolean(u));
  const candidates = uploads.filter((u) => !kit.logoUploadIds.includes(u.id));

  return (
    <>
      <div className="ed-brandlogos">
        {logos.map((logo) => (
          <span key={logo.id} className="ed-brandlogo-wrap">
            <button type="button" className="ed-brandlogo" onClick={() => onInsert(logo.id, logo.url)} title={`Insert ${logo.filename}`}>
              <img src={logo.url} alt={logo.filename} />
            </button>
            <button
              type="button"
              className="ed-brandcolor-x"
              onClick={() => onChange(kit.logoUploadIds.filter((id) => id !== logo.id))}
              aria-label="Remove logo"
            >
              ×
            </button>
          </span>
        ))}
        {logos.length === 0 && <p className="ed-panel-hint">No logos yet — pick from your uploads below.</p>}
      </div>
      {candidates.length > 0 && kit.logoUploadIds.length < 12 && (
        <>
          <p className="ed-panel-subhead">Add from uploads</p>
          <div className="ed-brandlogos">
            {candidates.slice(0, 8).map((u) => (
              <button
                key={u.id}
                type="button"
                className="ed-brandlogo ed-brandlogo-dim"
                onClick={() => onChange([...kit.logoUploadIds, u.id])}
                title={`Use ${u.filename} as logo`}
              >
                <img src={u.url} alt={u.filename} />
              </button>
            ))}
          </div>
        </>
      )}
    </>
  );
}
