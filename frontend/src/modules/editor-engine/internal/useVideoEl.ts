import { useEffect, useRef, useState } from "react";

/** HTMLVideoElement loader — muted/looping/playsinline by construction so
 *  canvas playback never hits autoplay policy. Frame pumping is separate. */
export function useVideoEl(src: string): HTMLVideoElement | undefined {
  const [video, setVideo] = useState<HTMLVideoElement | undefined>();
  useEffect(() => {
    const el = document.createElement("video");
    el.crossOrigin = "anonymous";
    el.muted = true;
    el.loop = true;
    el.playsInline = true;
    el.preload = "auto";
    const onReady = () => setVideo(el);
    el.addEventListener("canplay", onReady);
    el.src = src;
    el.load();
    return () => {
      el.removeEventListener("canplay", onReady);
      el.pause();
      el.removeAttribute("src");
      el.load();
    };
  }, [src]);
  return video;
}

/**
 * Redraws the host layer every frame while `active` — the engine behind
 * video playback and animated gifs on canvas. Uses Konva's own animation
 * so frames sync with the renderer instead of fighting it.
 */
export function useLayerPump(active: boolean, getNode: () => { getLayer(): import("konva/lib/Layer").Layer | null } | null) {
  const animRef = useRef<{ stop: () => void } | null>(null);
  useEffect(() => {
    if (!active) return;
    let raf = 0;
    let stopped = false;
    const tick = () => {
      if (stopped) return;
      const node = getNode();
      node?.getLayer()?.batchDraw();
      raf = requestAnimationFrame(tick);
    };
    raf = requestAnimationFrame(tick);
    animRef.current = { stop: () => { stopped = true; cancelAnimationFrame(raf); } };
    return () => {
      stopped = true;
      cancelAnimationFrame(raf);
    };
  }, [active, getNode]);
}
