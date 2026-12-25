import { useCallback, useEffect, useState } from "react";
import { useDocumentStore } from "./documentStore";
import { PagePreview } from "./PagePreview";

/**
 * Fullscreen playback — arrow keys/space/click advance, backspace rewinds,
 * esc exits. Renders the same read-only scene as the thumbnails at window
 * scale with a simple fade between slides.
 */
export function PresentMode({
  startIndex,
  onExit,
}: {
  startIndex: number;
  onExit: () => void;
}) {
  const doc = useDocumentStore((s) => s.doc);
  const [index, setIndex] = useState(startIndex);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });

  const total = doc?.pages.length ?? 0;
  const forward = useCallback(() => setIndex((i) => Math.min(total - 1, i + 1)), [total]);
  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onExit();
      else if (e.key === "ArrowRight" || e.key === " " || e.key === "Enter") forward();
      else if (e.key === "ArrowLeft" || e.key === "Backspace") back();
    };
    const onResize = () => setSize({ w: window.innerWidth, h: window.innerHeight });
    document.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      document.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [onExit, forward, back]);

  if (!doc || total === 0) return null;
  const page = doc.pages[Math.min(index, total - 1)]!;
  const scale = Math.min((size.w * 0.92) / doc.width, (size.h * 0.9) / doc.height);
  const widthPx = Math.round(doc.width * scale);

  return (
    <div className="ed-present" role="dialog" aria-label="Presentation playback" onClick={forward}>
      <div className="ed-present-slide" key={page.id}>
        <PagePreview page={page} width={widthPx} docWidth={doc.width} docHeight={doc.height} />
      </div>
      <div className="ed-present-ui" onClick={(e) => e.stopPropagation()}>
        <span className="ed-present-count">{index + 1} / {total}</span>
        <span className="ed-present-nav">
          <button type="button" onClick={back} disabled={index === 0} aria-label="Previous slide">
            <svg viewBox="0 0 16 16" width="14" height="14"><path d="M10 3 5 8l5 5" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" onClick={forward} disabled={index === total - 1} aria-label="Next slide">
            <svg viewBox="0 0 16 16" width="14" height="14"><path d="M6 3l5 5-5 5" stroke="currentColor" strokeWidth="1.7" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" onClick={onExit} aria-label="Exit presentation" className="ed-present-exit">
            <svg viewBox="0 0 16 16" width="14" height="14"><path d="m4 4 8 8m0-8-8 8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
          </button>
        </span>
      </div>
    </div>
  );
}
