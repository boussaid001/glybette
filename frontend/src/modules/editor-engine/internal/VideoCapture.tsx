import { useEffect, useRef, useState } from "react";
import type Konva from "konva";
import type { SlidePage } from "@core/document";
import { AnimatedPage } from "./AnimatedPage";

/**
 * Self-clocked animated page for video capture — runs its own rAF clock and
 * restarts it whenever the page index changes. The page is swapped in-place
 * (never remounted) so the underlying canvas — and therefore the recorder's
 * captureStream — survives the whole recording.
 */
export function VideoCapture({
  page,
  pageIndex,
  width,
  docWidth,
  docHeight,
  stageRef,
}: {
  page: SlidePage;
  pageIndex: number;
  width: number;
  docWidth: number;
  docHeight: number;
  stageRef: (stage: Konva.Stage | null) => void;
}) {
  const [timeMs, setTimeMs] = useState(0);
  const stageInner = useRef<Konva.Stage | null>(null);

  // the clock restarts whenever the page index changes — the rAF writes are
  // async, so a swapped page always re-enters from t=0 within a frame
  useEffect(() => {
    let raf = 0;
    const start = performance.now();
    const tick = (now: number) => {
      setTimeMs(now - start);
      // canvas captureStream is dirty-driven — force a repaint every frame or
      // static slides produce zero frames. draw() repaints even when unchanged.
      stageInner.current?.draw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(raf);
  }, [pageIndex]);

  return (
    <AnimatedPage
      page={page}
      width={width}
      docWidth={docWidth}
      docHeight={docHeight}
      timeMs={timeMs}
      stageRef={(stage) => {
        stageInner.current = stage;
        stageRef(stage);
      }}
    />
  );
}
