import { useCallback, useEffect, useState } from "react";
import type { PresentationDocument } from "@core/document";
import { PagePreview } from "./PagePreview";

/**
 * Read-only player for public share links — same keyboard/click navigation
 * as present mode but driven by an injected document (no store, no chrome,
 * no editing surface). Brand footer keeps attribution quiet but present.
 */
export function PublicPlayer({ doc }: { doc: PresentationDocument }) {
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });

  const total = doc.pages.length;
  const forward = useCallback(() => setIndex((i) => Math.min(total - 1, i + 1)), [total]);
  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "ArrowRight" || e.key === " " || e.key === "Enter") forward();
      else if (e.key === "ArrowLeft" || e.key === "Backspace") back();
    };
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [forward, back]);

  const page = doc.pages[index];
  if (!page) return null;

  const scale = Math.min((size.w - 32) / doc.width, (size.h - 80) / doc.height);
  const width = Math.floor(doc.width * scale);

  return (
    <div className="ed-public" onClick={forward} role="presentation">
      <div className="ed-public-stage">
        <PagePreview page={page} width={width} docWidth={doc.width} docHeight={doc.height} />
      </div>
      <div className="ed-public-bar" onClick={(e) => e.stopPropagation()}>
        <span className="ed-public-title">{doc.title}</span>
        <div className="ed-public-nav">
          <button type="button" onClick={back} disabled={index === 0} aria-label="Previous slide">
            <svg viewBox="0 0 14 14" width="13" height="13"><path d="M9 3 5 7l4 4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <span className="ed-public-count">{index + 1} / {total}</span>
          <button type="button" onClick={forward} disabled={index >= total - 1} aria-label="Next slide">
            <svg viewBox="0 0 14 14" width="13" height="13"><path d="m5 3 4 4-4 4" stroke="currentColor" strokeWidth="1.6" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </div>
        <a className="ed-public-brand" href="/" target="_blank" rel="noreferrer">
          Made with <strong>Glybette</strong>
        </a>
      </div>
    </div>
  );
}
