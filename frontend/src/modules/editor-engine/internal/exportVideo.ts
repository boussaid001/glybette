/**
 * Video export — records the animated playback of every page with a
 * MediaRecorder over the offscreen stage canvas. Real-time by nature:
 * entrances are wall-clock driven, so the capture duration is the sum of
 * page dwells. Transitions are rendered as cuts in v1.
 */
import type { PresentationDocument } from "@core/document";

export function pickVideoMime(): string | null {
  if (typeof MediaRecorder === "undefined") return null;
  for (const mime of ["video/webm;codecs=vp9", "video/webm", "video/mp4"]) {
    if (MediaRecorder.isTypeSupported(mime)) return mime;
  }
  return null;
}

export function pageDwellMs(page: PresentationDocument["pages"][number]): number {
  const base = page.durationMs ?? 3000;
  // never cut an entrance short — dwell at least as long as the last animation ends
  const tail = page.elements.reduce((max, el) => {
    if (!el.animation) return max;
    return Math.max(max, el.animation.delayMs + el.animation.durationMs);
  }, 0);
  return Math.max(base, tail + 600);
}

export async function recordVideo({
  doc,
  canvas,
  setPageIndex,
  onProgress,
}: {
  doc: PresentationDocument;
  canvas: HTMLCanvasElement;
  setPageIndex: (index: number) => void;
  onProgress?: (pageIndex: number, total: number) => void;
}): Promise<Blob | null> {
  const mime = pickVideoMime();
  if (!mime) return null;
  // manual mode — captureStream(fps) only produces frames when the canvas is
  // dirtied, but Konva stops redrawing once entrances finish (and most slides
  // have no entrances at all). requestFrame() grabs the current contents
  // whether or not anything changed.
  const stream = canvas.captureStream(0);
  const track = stream.getVideoTracks()[0] as CanvasCaptureMediaStreamTrack | undefined;
  const recorder = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8_000_000 });
  const chunks: Blob[] = [];
  recorder.ondataavailable = (e) => {
    if (e.data.size > 0) chunks.push(e.data);
  };
  const done = new Promise<Blob>((resolve) => {
    recorder.onstop = () => resolve(new Blob(chunks, { type: mime.split(";")[0] ?? "video/webm" }));
  });

  recorder.start(250);
  const pump = window.setInterval(() => {
    try {
      track?.requestFrame?.();
    } catch {
      /* track ended */
    }
  }, 33); // ~30fps
  for (let i = 0; i < doc.pages.length; i++) {
    setPageIndex(i);
    onProgress?.(i, doc.pages.length);
    // let react mount the page, then record its full dwell in real time
    await new Promise((r) => window.setTimeout(r, pageDwellMs(doc.pages[i]!) + 300));
  }
  window.clearInterval(pump);
  recorder.stop();
  return done;
}
