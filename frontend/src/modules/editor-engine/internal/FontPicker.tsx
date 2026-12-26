import { useEffect, useMemo, useRef, useState } from "react";
import type { Element, TextElement } from "@core/document";
import { loadFontCatalog, preloadFontPreviews, ensureFontLoaded } from "./fontCatalog";
import type { CatalogEntry } from "./fontCatalog";

const PAGE_SIZE = 60;

/**
 * Font dropdown backed by the full Google Fonts catalog (~1800 families,
 * proxied through the backend). Search is the primary interface at this
 * scale; rows render in their own typeface, preview fonts batch-loading
 * slice by slice as the list scrolls.
 */
export function FontPicker({
  el,
  patch,
}: {
  el: TextElement;
  patch: (p: Partial<Element>) => void;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [catalog, setCatalog] = useState<CatalogEntry[] | null>(null);
  const [limit, setLimit] = useState(PAGE_SIZE);
  const ref = useRef<HTMLDivElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  useEffect(() => {
    if (!open) return;
    let alive = true;
    void loadFontCatalog().then((entries) => {
      if (alive) setCatalog(entries);
    });
    return () => {
      alive = false;
    };
  }, [open]);

  const filtered = useMemo(() => {
    if (!catalog) return [];
    const q = query.trim().toLowerCase();
    if (!q) return catalog;
    return catalog.filter((f) => f.family.toLowerCase().includes(q));
  }, [catalog, query]);

  const visible = useMemo(() => filtered.slice(0, limit), [filtered, limit]);

  // batch-load preview typefaces for the rows actually rendered
  useEffect(() => {
    if (!open || visible.length === 0) return;
    preloadFontPreviews(visible.slice(0, 40).map((f) => f.family));
  }, [open, visible]);

  // the current font must render correctly in the picker button + canvas
  useEffect(() => {
    if (open && el.fontFamily) ensureFontLoaded(el.fontFamily);
  }, [open, el.fontFamily]);

  const onScroll = () => {
    const node = listRef.current;
    if (!node) return;
    if (node.scrollTop + node.clientHeight > node.scrollHeight - 240) {
      setLimit((cur) => (cur < filtered.length ? cur + PAGE_SIZE : cur));
    }
  };

  const onQuery = (value: string) => {
    setQuery(value);
    setLimit(PAGE_SIZE);
    listRef.current?.scrollTo({ top: 0 });
  };

  return (
    <div className="ed-tmenuwrap" ref={ref}>
      <button
        type="button"
        className="ed-tbtn ed-fontbtn"
        onClick={() => setOpen((v) => !v)}
        title="Font family"
        aria-label="Font family"
        aria-expanded={open}
      >
        <span className="ed-fontbtn-name" style={{ fontFamily: el.fontFamily }}>
          {el.fontFamily}
        </span>
        <svg viewBox="0 0 12 12" width="9" height="9"><path d="m3 4.5 3 3 3-3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div className="ed-fontmenu" role="listbox" aria-label="Fonts">
          <input
            className="ed-fontmenu-search"
            placeholder="Search all fonts"
            value={query}
            onChange={(e) => onQuery(e.target.value)}
            autoFocus
          />
          <div className="ed-fontmenu-list" ref={listRef} onScroll={onScroll}>
            {catalog === null &&
              Array.from({ length: 7 }, (_, i) => (
                <div key={i} className="ed-fontmenu-skeleton" style={{ width: `${52 + ((i * 13) % 34)}%` }} />
              ))}
            {visible.map((f) => (
              <button
                key={f.family}
                type="button"
                role="option"
                aria-selected={el.fontFamily === f.family}
                className={`ed-fontmenu-item${el.fontFamily === f.family ? " is-current" : ""}`}
                style={{ fontFamily: f.family }}
                onClick={() => {
                  ensureFontLoaded(f.family);
                  patch({ fontFamily: f.family } as Partial<Element>);
                  setOpen(false);
                  setQuery("");
                }}
              >
                {f.family}
              </button>
            ))}
            {catalog !== null && filtered.length === 0 && (
              <div className="ed-fontmenu-empty">No fonts match “{query}”</div>
            )}
            {catalog !== null && filtered.length > visible.length && (
              <div className="ed-fontmenu-more">{filtered.length - visible.length} more — keep scrolling</div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
