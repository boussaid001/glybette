import { useCallback, useEffect, useState } from "react";
import { useDocumentStore } from "./documentStore";
import { AnimatedPage } from "./AnimatedPage";
import { PagePreview } from "./PagePreview";

type TransitionType = "none" | "fade" | "slide" | "zoom" | "wipe";

function fmt(seconds: number): string {
  const m = Math.floor(seconds / 60);
  const s = seconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

/**
 * Fullscreen playback with motion: per-page transitions (CSS-driven),
 * element entrance animations (clock-driven inside the scene), autoplay
 * from per-page dwell times, and presenter tools — notes, timer, next.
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
  const [timeMs, setTimeMs] = useState(0);
  const [autoplay, setAutoplay] = useState(false);
  const [presenter, setPresenter] = useState(false);
  const [elapsed, setElapsed] = useState(0);
  const [prevIndex, setPrevIndex] = useState<number | null>(null);

  const total = doc?.pages.length ?? 0;
  const forward = useCallback(() => {
    setIndex((i) => {
      if (i >= total - 1) return i;
      setPrevIndex(i);
      return i + 1;
    });
  }, [total]);
  const back = useCallback(() => {
    setIndex((i) => {
      if (i <= 0) return i;
      setPrevIndex(i);
      return i - 1;
    });
  }, []);

  // playback clock — the reset happens during render (adjust-state pattern),
  // the rAF loop only ever writes asynchronously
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

  // presenter timer
  useEffect(() => {
    if (!presenter) return;
    const t = window.setInterval(() => setElapsed((e) => e + 1), 1000);
    return () => window.clearInterval(t);
  }, [presenter]);

  // autoplay — dwell from the page's durationMs (default 5s)
  useEffect(() => {
    if (!autoplay || !doc) return;
    const page = doc.pages[Math.min(index, total - 1)];
    const dwell = page?.durationMs ?? 5000;
    const timer = window.setTimeout(() => {
      if (index < total - 1) forward();
      else setAutoplay(false);
    }, dwell);
    return () => window.clearTimeout(timer);
  }, [autoplay, index, doc, total, forward]);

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
  const scale = Math.min((size.w * 0.92) / doc.width, (size.h * 0.86) / doc.height);
  const widthPx = Math.round(doc.width * scale);
  const transition: TransitionType = page.transition?.type ?? "none";
  const transitionMs = page.transition?.durationMs ?? 600;
  const prevPage = prevIndex !== null && prevIndex !== index ? doc.pages[prevIndex] : null;
  const nextPage = index < total - 1 ? doc.pages[index + 1] : null;

  return (
    <div className="ed-present" role="dialog" aria-label="Presentation playback" onClick={forward}>
      <div className="ed-present-stage">
        {prevPage && transition !== "none" && (
          <div className="ed-present-slide ed-present-outgoing" key={`out-${prevPage.id}`}>
            <PagePreview page={prevPage} width={widthPx} docWidth={doc.width} docHeight={doc.height} />
          </div>
        )}
        <div
          className={`ed-present-slide ed-trans-${transition}`}
          key={page.id}
          style={{ "--trans-ms": `${transitionMs}ms` } as React.CSSProperties}
        >
          <AnimatedPage page={page} width={widthPx} docWidth={doc.width} docHeight={doc.height} timeMs={timeMs} />
        </div>
      </div>

      {presenter && (
        <div className="ed-presenter" onClick={(e) => e.stopPropagation()}>
          <div className="ed-presenter-notes">
            <span className="ed-presenter-label">Notes</span>
            <p>{page.notes?.trim() || "No notes for this slide."}</p>
          </div>
          <div className="ed-presenter-side">
            <span className="ed-presenter-timer">{fmt(elapsed)}</span>
            {nextPage && (
              <div className="ed-presenter-next">
                <span className="ed-presenter-label">Next</span>
                <PagePreview page={nextPage} width={150} docWidth={doc.width} docHeight={doc.height} />
              </div>
            )}
          </div>
        </div>
      )}

      <div className="ed-present-ui" onClick={(e) => e.stopPropagation()}>
        <span className="ed-present-count">{index + 1} / {total}</span>
        <span className="ed-present-nav">
          <button
            type="button"
            className={presenter ? "ed-on" : ""}
            onClick={() => setPresenter((v) => !v)}
            aria-label="Presenter view"
            title="Presenter view — notes, timer, next slide"
          >
            <svg viewBox="0 0 16 16" width="14" height="14"><rect x="1.5" y="3" width="13" height="8.5" rx="1.5" stroke="currentColor" strokeWidth="1.4" fill="none" /><path d="M5.5 14h5M8 11.5V14" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" /></svg>
          </button>
          <button
            type="button"
            className={autoplay ? "ed-on" : ""}
            onClick={() => setAutoplay((v) => !v)}
            aria-label="Autoplay"
            title="Autoplay — advance on each page's timing"
          >
            <svg viewBox="0 0 16 16" width="14" height="14"><circle cx="8" cy="8" r="6.2" stroke="currentColor" strokeWidth="1.3" fill="none" /><path d="M6.6 5.4v5.2l4.2-2.6Z" fill="currentColor" /></svg>
          </button>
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
