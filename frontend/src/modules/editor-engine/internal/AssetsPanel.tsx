import { useEffect, useRef, useState } from "react";
import { searchAssets, searchIcons, acquireAsset, streamUrl, fetchIconBatch } from "@core/assets";
import type { Asset, IconResult } from "@core/assets";
import { insertAcquiredImage, insertAcquiredVideo, insertExternalIcon } from "./elementInsert";

type Segment = "icons" | "photo" | "illustration" | "gif" | "video";

const SEGMENT_ICONS: Record<Segment, string> = {
  icons: "M12 2 2 12l10 10 10-10z M12 7l-5 5 5 5 5-5z", // layered shapes — vector glyphs
  photo: "M3 5h18v14H3z M3 15l5-5 4 4 3-3 6 6 M15 8.5h.01", // image
  illustration: "M12 19l7-7 3 3-7 7-3-3z M18 13l-1.5-7.5L2 2l3.5 14.5L13 18l5-5z M2 2l7.586 7.586", // pen tool
  gif: "M4 5h16v14H4z M8 5v14 M16 5v14 M4 10h4 M4 15h4 M16 10h4 M16 15h4", // film strip
  video: "M8 5.5v13l11-6.5z", // play
};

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
  const [svgMap, setSvgMap] = useState<Record<string, string>>({});
  const svgCache = useRef<Record<string, string>>({});
  const seq = useRef(0);
  const [hasMore, setHasMore] = useState(false);
  const [errored, setErrored] = useState(false);
  const [retryNonce, setRetryNonce] = useState(0);
  const [loadingMore, setLoadingMore] = useState(false);
  const pageRef = useRef(1);

  // debounce keystrokes — upstream quota is precious, every search counts
  useEffect(() => {
    const t = setTimeout(() => setDebounced(query.trim()), 350);
    return () => clearTimeout(t);
  }, [query]);

  // one batch request for the whole grid — the backend generates
  // vectors locally from cdn-mirrored open data, no rate limits
  const hydrateSvgs = (rows: IconResult[]) => {
    const missing = rows.map((r) => r.full).filter((f) => !svgCache.current[f]);
    if (!missing.length) return;
    void fetchIconBatch(missing).then((svgs) => {
      Object.assign(svgCache.current, svgs);
      setSvgMap({ ...svgCache.current });
    }).catch((err) => console.warn('[iconbatch]', err));
  };

  // a failed search must never masquerade as "no icons match": retry with
  // backoff across the backend's cold-start window, and if every attempt
  // fails surface an honest error state with manual recovery instead of a
  // corpse panel that never refires because the query text didn't change
  const withRetries = async <T,>(fn: () => Promise<T>): Promise<T> => {
    let lastErr: unknown;
    for (const wait of [0, 1500, 3500]) {
      if (wait) await new Promise((r) => setTimeout(r, wait));
      try {
        return await fn();
      } catch (err) {
        lastErr = err;
      }
    }
    throw lastErr;
  };
  const fetchIcons = (q: string, start: number) => searchIcons(q, 48, start);

  useEffect(() => {
    const mine = ++seq.current;
    pageRef.current = 1;
    setLoading(true);
    if (segment === "icons") {
      const q = debounced || "home";
      void withRetries(() => fetchIcons(q, 0))
        .then(({ icons: rows, total }) => {
          if (seq.current !== mine) return;
          setIcons(rows);
          setHasMore(rows.length < total);
          setErrored(false);
          hydrateSvgs(rows);
        })
        .catch(() => { if (seq.current === mine) { setIcons([]); setErrored(true); } })
        .finally(() => { if (seq.current === mine) setLoading(false); });
    } else {
      void withRetries(() => searchAssets(debounced, segment, 1))
        .then((data) => {
          if (seq.current !== mine) return;
          setAssets(data.assets);
          setConfigured(data.configured);
          setHasMore(data.assets.length >= 20);
          setErrored(false);
        })
        .catch(() => { if (seq.current === mine) { setAssets([]); setErrored(true); } })
        .finally(() => { if (seq.current === mine) setLoading(false); });
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [segment, debounced, retryNonce]);

  // paging forward appends into the visible grid — catalog positions are
  // stable within a query, so a user scrolling deep never loses their place
  const loadMore = async () => {
    if (loadingMore || loading) return;
    const mine = seq.current;
    setLoadingMore(true);
    try {
      if (segment === "icons") {
        const { icons: rows, total } = await fetchIcons(debounced || "home", icons.length);
        if (seq.current !== mine) return;
        const seen = new Set(icons.map((i) => i.full));
        const fresh = rows.filter((r) => !seen.has(r.full));
        const merged = [...icons, ...fresh];
        setIcons(merged);
        setHasMore(merged.length < total);
        hydrateSvgs(fresh);
      } else {
        const next = pageRef.current + 1;
        const data = await searchAssets(debounced, segment, next);
        if (seq.current !== mine) return;
        const seen = new Set(assets.map((a) => `${a.type}-${a.id}`));
        const fresh = data.assets.filter((a) => !seen.has(`${a.type}-${a.id}`));
        pageRef.current = next;
        setAssets([...assets, ...fresh]);
        setHasMore(data.assets.length >= 20);
      }
    } catch {
      // paging failure is silent — the user simply retries the button
    } finally {
      if (seq.current === mine) setLoadingMore(false);
    }
  };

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
      // the grid batch almost always already has the vector — zero network
      let svg = svgCache.current[icon.full];
      if (!svg) {
        const svgs = await fetchIconBatch([icon.full]);
        svg = svgs[icon.full];
      }
      if (svg?.includes("<svg")) insertExternalIcon(svg);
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
            title={s.label}
            aria-label={s.label}
          >
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
              <path d={SEGMENT_ICONS[s.id]} />
            </svg>
            <span className="ed-assets-segment-label">{s.label}</span>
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
                : svgMap[icon.full]
                  ? <span className="ed-assets-iconrender" dangerouslySetInnerHTML={{ __html: svgMap[icon.full]! }} />
                  : <span className="ed-assets-iconloading" />}
            </button>
          ))}
          {icons.length === 0 && (errored ? (
            <div className="ed-assets-empty">
              <p>The library is still warming up — one moment.</p>
              <button type="button" className="ed-assets-retry" onClick={() => { setErrored(false); setRetryNonce((n) => n + 1); }}>Retry</button>
            </div>
          ) : (
            <p className="ed-assets-empty">No icons match — try a simpler word.</p>
          ))}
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
          {assets.length === 0 && (errored ? (
            <div className="ed-assets-empty">
              <p>The library is unreachable — check your connection.</p>
              <button type="button" className="ed-assets-retry" onClick={() => { setErrored(false); setRetryNonce((n) => n + 1); }}>Retry</button>
            </div>
          ) : (
            <p className="ed-assets-empty">Nothing found — try another word.</p>
          ))}
        </div>
      )}

      {!loading && hasMore && (segment === "icons" ? icons.length > 0 : assets.length > 0) && (
        <button
          type="button"
          className="ed-assets-loadmore"
          onClick={() => void loadMore()}
          disabled={loadingMore}
          data-testid="assets-loadmore"
        >
          {loadingMore ? <span className="ed-assets-spinner" /> : "Load more"}
        </button>
      )}

      {segment !== "icons" && (
        <p className="ed-assets-credit">
          Media by <a href="https://pixabay.com" target="_blank" rel="noreferrer">Pixabay</a>
        </p>
      )}
    </div>
  );
}
