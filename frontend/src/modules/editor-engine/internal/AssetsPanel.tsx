import { useEffect, useRef, useState } from "react";
import { searchAssets, searchIcons, acquireAsset, iconSvgUrl, streamUrl } from "@core/assets";
import type { Asset, IconResult } from "@core/assets";
import { insertAcquiredImage, insertAcquiredVideo, insertExternalIcon } from "./elementInsert";

type Segment = "icons" | "photo" | "illustration" | "gif" | "video";

const SEGMENTS: { id: Segment; label: string }[] = [
  { id: "icons", label: "Icons" },
  { id: "photo", label: "Photos" },
  { id: "illustration", label: "Graphics" },
  { id: "gif", label: "GIFs" },
  { id: "video", label: "Videos" },
];

/**
 * The media library — 300k open-source icons plus Pixabay's 6M photos,
 * illustrations, GIFs and videos, searchable without leaving the editor.
 * Inserting downloads the bytes server-side into local storage, so placed
 * media behaves exactly like a user upload across sync, reload and export.
 */
export function AssetsPanel() {
  const [segment, setSegment] = useState<Segment>("icons");
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [icons, setIcons] = useState<IconResult[]>([]);
  const [assets, setAssets] = useState<Asset[]>([]);
  const [configured, setConfigured] = useState(true);
  const [loading, setLoading] = useState(false);
  const [inserting, setInserting] = useState<string | null>(null);
  const seq = useRef(0);

  // debounce keystrokes — upstream quota is precious, every search counts
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  useEffect(() => {
    const mine = ++seq.current;
    setLoading(true);
    if (segment === "icons") {
      const q = debounced || "home";
      void searchIcons(q, 48)
        .then((rows) => { if (seq.current === mine) setIcons(rows); })
        .catch(() => { if (seq.current === mine) setIcons([]); })
        .finally(() => { if (seq.current === mine) setLoading(false); });
    } else {
      void searchAssets(debounced, segment)
        .then((data) => {
          if (seq.current !== mine) return;
          setAssets(data.assets);
          setConfigured(data.configured);
        })
        .catch(() => { if (seq.current === mine) setAssets([]); })
        .finally(() => { if (seq.current === mine) setLoading(false); });
    }
  }, [segment, debounced]);

  const insertAsset = async (asset: Asset) => {
    if (inserting) return;
    setInserting(asset.id);
    try {
      // videos embed straight from the pixabay cdn — explicitly allowed by
      // the api terms ("videos may be embedded directly") and the only
      // interactive-weight path: even tiny renditions run 10-25MB, far too
      // heavy for download-on-click. images must be acquired: permanent
      // hotlinking is forbidden for them, and they're light enough to afford it
      // playback streams through the backend proxy: same-origin bytes mean
      // no cors failure, no canvas tainting, correct video/mp4 mime, and
      // range passthrough keeps trim seeking instant
      if (asset.type === "video") {
        insertAcquiredVideo(streamUrl(asset.fullUrl), asset.width, asset.height);
      } else if (asset.type === "gif") {
        insertAcquiredVideo(streamUrl(asset.fullUrl), asset.width, asset.height, true);
      } else {
        const local = await acquireAsset(asset.fullUrl, `${asset.source}-${asset.id}`);
        insertAcquiredImage(local.url, asset.width, asset.height);
      }
    } finally {
      setInserting(null);
    }
  };

  const insertIcon = async (icon: IconResult) => {
    if (inserting) return;
    setInserting(icon.full);
    try {
      const res = await fetch(iconSvgUrl(icon.prefix, icon.name));
      const svg = await res.text();
      if (svg.includes("<svg")) insertExternalIcon(svg);
    } finally {
      setInserting(null);
    }
  };

  return (
    <div className="ed-assets" data-testid="assets-panel">
      <div className="ed-assets-searchrow">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="11" cy="11" r="7" /><path d="m20 20-3.5-3.5" /></svg>
        <input
          className="ed-assets-search"
          placeholder={segment === "icons" ? "Search 300k icons" : "Search millions of images"}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          data-testid="assets-search"
        />
      </div>
      <div className="ed-assets-segments" role="tablist">
        {SEGMENTS.map((s) => (
          <button
            key={s.id}
            type="button"
            role="tab"
            aria-selected={segment === s.id}
            className={`ed-assets-segment${segment === s.id ? " is-active" : ""}`}
            onClick={() => setSegment(s.id)}
            data-testid={`segment-${s.id}`}
          >
            {s.label}
          </button>
        ))}
      </div>

      {!configured && segment !== "icons" && (
        <div className="ed-assets-notice">
          <strong>Photo library not configured yet.</strong>
          <span>Create a free key at pixabay.com/api/docs and set PIXABAY_API_KEY in the backend .env — icons work regardless.</span>
        </div>
      )}

      {loading && (
        <div className="ed-assets-grid">
          {Array.from({ length: 9 }, (_, i) => <div key={i} className="ed-assets-skeleton" />)}
        </div>
      )}

      {!loading && segment === "icons" && (
        <div className="ed-assets-grid ed-assets-icons">
          {icons.map((icon) => (
            <button
              key={icon.full}
              type="button"
              className="ed-assets-iconbtn"
              title={icon.name}
              data-testid={`icon-${icon.full}`}
              onClick={() => void insertIcon(icon)}
            >
              {inserting === icon.full
                ? <span className="ed-assets-spinner" />
                : <img src={iconSvgUrl(icon.prefix, icon.name)} alt={icon.name} loading="lazy" />}
            </button>
          ))}
          {icons.length === 0 && <p className="ed-assets-empty">No icons match — try a simpler word.</p>}
        </div>
      )}

      {!loading && segment !== "icons" && configured && (
        <div className="ed-assets-grid ed-assets-media">
          {assets.map((asset) => (
            <button
              key={`${asset.type}-${asset.id}`}
              type="button"
              className="ed-assets-mediabtn"
              title={`${asset.author ? `by ${asset.author} · ` : ""}click to insert`}
              data-testid={`asset-${asset.id}`}
              onClick={() => void insertAsset(asset)}
            >
              {inserting === asset.id && <span className="ed-assets-veil"><span className="ed-assets-spinner" /></span>}
              <img src={asset.thumbUrl} alt="" loading="lazy" />
              {asset.type === "video" && (
                <span className="ed-assets-playbadge">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor"><path d="M8 5v14l11-7z" /></svg>
                </span>
              )}
            </button>
          ))}
          {assets.length === 0 && <p className="ed-assets-empty">Nothing found — try another word.</p>}
        </div>
      )}

      <p className="ed-assets-credit">
        {segment === "icons"
          ? "Icons from open-source sets via Iconify"
          : <>Images and videos from <a href="https://pixabay.com" target="_blank" rel="noreferrer">Pixabay</a></>}
      </p>
    </div>
  );
}
