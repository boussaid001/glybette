import { addElement, newId } from "@core/document";
import type { ChartElement, IconElement, LineElement, QrElement, TableElement } from "@core/document";
import { useDocumentStore } from "./documentStore";

function insertElement(el: Parameters<typeof addElement>[2]) {
  const { doc, activePageId, mutate, select } = useDocumentStore.getState();
  const pageId = activePageId ?? doc?.pages[0]?.id;
  if (!doc || !pageId) return;
  mutate((d) => addElement(d, pageId, el));
  select(el.id);
}

function centered(width: number, height: number) {
  const doc = useDocumentStore.getState().doc;
  if (!doc) return { x: 0, y: 0 };
  return { x: Math.round((doc.width - width) / 2), y: Math.round((doc.height - height) / 2) };
}

/* ---- line variants ---- */

export const LINE_VARIANTS: { label: string; dash?: boolean; arrowEnd?: boolean; arrowStart?: boolean; tension?: number; preview: string }[] = [
  { label: "Straight", preview: "M4 22h36" },
  { label: "Dashed", dash: true, preview: "M4 22h36" },
  { label: "Arrow", arrowEnd: true, preview: "M4 22h30m0 0-6-5m6 5-6 5" },
  { label: "Double arrow", arrowEnd: true, arrowStart: true, preview: "M10 22h24m0 0-6-5m6 5-6 5M10 22l6-5m-6 5 6 5" },
  { label: "Curved", tension: 1, preview: "M4 26q18-16 36 0" },
  { label: "Curved arrow", tension: 1, arrowEnd: true, preview: "M4 26q16-16 34-2m0 0-2-7m2 7-7-1" },
];

export function insertLine(variant: (typeof LINE_VARIANTS)[number]) {
  const width = 480;
  const height = variant.tension ? 120 : 40;
  const pos = centered(width, height);
  insertElement({
    id: newId(), type: "line",
    ...pos, width, height,
    rotation: 0, opacity: 1,
    stroke: "#17171c", strokeWidth: 5,
    ...(variant.dash ? { dash: true } : {}),
    ...(variant.arrowEnd ? { arrowEnd: true } : {}),
    ...(variant.arrowStart ? { arrowStart: true } : {}),
    ...(variant.tension ? { tension: variant.tension } : {}),
  } as LineElement);
}

export function insertIcon(name: string) {
  const size = 160;
  const pos = centered(size, size);
  insertElement({
    id: newId(), type: "icon",
    ...pos, width: size, height: size,
    rotation: 0, opacity: 1,
    icon: name, color: "#17171c",
  } as IconElement);
}

export function insertTable() {
  const width = 760;
  const height = 400;
  const pos = centered(width, height);
  insertElement({
    id: newId(), type: "table",
    ...pos, width, height,
    rotation: 0, opacity: 1,
    rows: [
      ["Name", "Role", "Status"],
      ["Ada Lovelace", "Engineer", "On track"],
      ["Alan Turing", "Research", "Review"],
      ["Grace Hopper", "Compiler", "Shipped"],
    ],
    headerFill: "#c3f26a", borderColor: "#d4d4d8", textColor: "#17171c",
  } as TableElement);
}

export const CHART_PRESETS: { type: ChartElement["chartType"]; label: string; values: number[]; colors: string[] }[] = [
  { type: "bar", label: "Bar chart", values: [42, 68, 55, 90, 74], colors: ["#a3c400", "#8b5cf6", "#6ec5ff", "#ffd15c", "#ff6b57"] },
  { type: "barh", label: "Horizontal bar", values: [88, 64, 47, 32], colors: ["#8b5cf6", "#6ec5ff", "#a3c400", "#ffd15c"] },
  { type: "line", label: "Line chart", values: [30, 55, 42, 78, 64, 92], colors: ["#8b5cf6"] },
  { type: "area", label: "Area chart", values: [24, 48, 38, 70, 58, 86], colors: ["#0fb5a8"] },
  { type: "pie", label: "Pie chart", values: [42, 28, 18, 12], colors: ["#a3c400", "#6ec5ff", "#ffd15c", "#ff6b57"] },
  { type: "donut", label: "Donut chart", values: [55, 25, 20], colors: ["#8b5cf6", "#6ec5ff", "#f6c6d9"] },
  { type: "progress", label: "Progress ring", values: [72], colors: ["#a3c400", "#e9e9ee"] },
  { type: "gauge", label: "Gauge", values: [64], colors: ["#ff6b57", "#e9e9ee"] },
  { type: "radar", label: "Radar chart", values: [80, 55, 90, 65, 75, 60], colors: ["#8b5cf6", "#e4e4e8"] },
  { type: "funnel", label: "Funnel", values: [100, 68, 42, 21], colors: ["#8b5cf6", "#6ec5ff", "#a3c400", "#ffd15c"] },
];

export function insertChart(preset: (typeof CHART_PRESETS)[number]) {
  const width = 560;
  const height = 420;
  const pos = centered(width, height);
  insertElement({
    id: newId(), type: "chart",
    ...pos, width, height,
    rotation: 0, opacity: 1,
    chartType: preset.type,
    labels: preset.values.map((_, i) => `Item ${i + 1}`),
    values: preset.values,
    colors: preset.colors,
  } as ChartElement);
}

export function insertQr(content: string) {
  const size = 280;
  const pos = centered(size, size);
  insertElement({
    id: newId(), type: "qr",
    ...pos, width: size, height: size,
    rotation: 0, opacity: 1,
    content, foreground: "#17171c", background: "#ffffff",
  } as QrElement);
}

/* ---- asset catalog inserts — bytes are already local: acquisition
   downloaded them server-side before insertion, so these behave exactly
   like user uploads across sync, persistence and export ---- */

export function insertAcquiredImage(url: string, width: number, height: number) {
  const doc = useDocumentStore.getState().doc;
  if (!doc) return;
  // fit inside 60% of the canvas preserving aspect
  const maxW = doc.width * 0.6;
  const maxH = doc.height * 0.6;
  const scale = Math.min(maxW / Math.max(width, 1), maxH / Math.max(height, 1), 1);
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const pos = centered(w, h);
  insertElement({
    id: newId(), type: "image",
    ...pos, width: w, height: h,
    rotation: 0, opacity: 1,
    src: url, fit: "cover",
  } as Parameters<typeof insertElement>[0]);
}

export function insertAcquiredVideo(url: string, width: number, height: number, autoplay = false) {
  const doc = useDocumentStore.getState().doc;
  if (!doc) return;
  const maxW = doc.width * 0.6;
  const maxH = doc.height * 0.6;
  const scale = Math.min(maxW / Math.max(width, 1), maxH / Math.max(height, 1), 1);
  const w = Math.round(width * scale);
  const h = Math.round(height * scale);
  const pos = centered(w, h);
  insertElement({
    id: newId(), type: "video",
    ...pos, width: w, height: h,
    rotation: 0, opacity: 1,
    // gifs arrive as animation mp4s — autoplaying, muted and looping is the
    // universal gif vernacular; a regular video starts paused
    src: url, fit: "cover", playing: autoplay, muted: true, loop: autoplay,
  } as Parameters<typeof insertElement>[0]);
}

/** External (iconify) icons carry their svg markup — recoloring happens at
 *  render time through the color property, same as bundled icons. */
export function insertExternalIcon(svg: string) {
  const size = 160;
  const pos = centered(size, size);
  insertElement({
    id: newId(), type: "icon",
    ...pos, width: size, height: size,
    rotation: 0, opacity: 1,
    icon: "external", color: "#17171c", svg,
  } as IconElement);
}
