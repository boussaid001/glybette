import { useCallback, useEffect, useState } from "react";
import type { PresentationDocument } from "@core/document";
import { AnimatedPage } from "./AnimatedPage";

/**
 * Read-only player for public share links — same keyboard/click navigation
 * as present mode but driven by an injected document (no store, no chrome,
 * no editing surface). Brand footer keeps attribution quiet but present.
 */
export function PublicPlayer({ doc }: { doc: PresentationDocument }) {
  const [index, setIndex] = useState(0);
  const [size, setSize] = useState({ w: window.innerWidth, h: window.innerHeight });
  const [timeMs, setTimeMs] = useState(0);

  const total = doc.pages.length;
  const forward = useCallback(() => setIndex((i) => Math.min(total - 1, i + 1)), [total]);
  const back = useCallback(() => setIndex((i) => Math.max(0, i - 1)), []);

  // playback clock — reset during render, rAF writes asynchronously
  const [clockedIndex, setClockedIndex] = useState(index);
  if (clockedIndex !== index) {
    setClockedIndex(index);
    setTimeMs(0);
  }
  useEffect(() => {
    const start = performance.now();
    let raf = 0;
    const tick = (now: number) => {
      setTimeMs(now - start);
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [index]);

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
  const transition = page.transition?.type ?? "none";
  const transitionMs = page.transition?.durationMs ?? 600;

  return (
    <div className="ed-public" onClick={forward} role="presentation">
      <div className="ed-public-stage">
        <div
          className={`ed-present-slide ed-trans-${transition}`}
          key={page.id}
          style={{ "--trans-ms": `${transitionMs}ms` } as React.CSSProperties}
        >
          <AnimatedPage page={page} width={width} docWidth={doc.width} docHeight={doc.height} timeMs={timeMs} />
        </div>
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
