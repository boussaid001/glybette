import { useEffect, useMemo, useRef, useState } from "react";
import { FONT_CATALOG } from "@core/document";
import type { Element, TextElement } from "@core/document";
import { googleFontsUrl } from "@core/document";

const CATEGORY_LABEL: Record<string, string> = {
  sans: "Sans serif",
  serif: "Serif",
  display: "Display",
  handwriting: "Handwriting",
  mono: "Monospace",
};

/**
 * Canva's font dropdown — search field on top, families rendered in their
 * own typeface, grouped by category. Preview fonts lazy-load in small
 * batches as the menu scrolls into them.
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
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  // preload the whole catalog once opened — fonts are small, and a picker
  // that shows wrong typefaces is useless. One batched stylesheet.
  useEffect(() => {
    if (!open) return;
    const url = googleFontsUrl(FONT_CATALOG.map((f) => f.family));
    if (!url) return;
    const id = "ed-fontcatalog";
    if (document.getElementById(id)) return;
    const link = document.createElement("link");
    link.id = id;
    link.rel = "stylesheet";
    link.href = url;
    document.head.appendChild(link);
  }, [open]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? FONT_CATALOG.filter((f) => f.family.toLowerCase().includes(q))
      : [...FONT_CATALOG];
    const groups = new Map<string, typeof FONT_CATALOG[number][]>();
    for (const f of list) {
      const arr = groups.get(f.category) ?? [];
      arr.push(f);
      groups.set(f.category, arr);
    }
    return groups;
  }, [query]);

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
            placeholder="Search fonts"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            autoFocus
          />
          <div className="ed-fontmenu-list">
            {[...filtered.entries()].map(([category, fonts]) => (
              <div key={category}>
                <div className="ed-fontmenu-cat">{CATEGORY_LABEL[category]}</div>
                {fonts.map((f) => (
                  <button
                    key={f.family}
                    type="button"
                    role="option"
                    aria-selected={el.fontFamily === f.family}
                    className={`ed-fontmenu-item${el.fontFamily === f.family ? " is-current" : ""}`}
                    style={{ fontFamily: f.family }}
                    onClick={() => {
                      patch({ fontFamily: f.family } as Partial<Element>);
                      setOpen(false);
                      setQuery("");
                    }}
                  >
                    {f.family}
                  </button>
                ))}
              </div>
            ))}
            {filtered.size === 0 && <div className="ed-fontmenu-empty">No fonts match “{query}”</div>}
          </div>
        </div>
      )}
    </div>
  );
}
