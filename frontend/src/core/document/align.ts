/**
 * Align & distribute — pure geometry over element bounding boxes.
 * Rotation is ignored for alignment purposes (same simplification Canva
 * makes for rotated multi-selections).
 */
import type { Element, PresentationDocument } from "./types";
import { updateElements } from "./operations";

export type AlignMode = "left" | "centerX" | "right" | "top" | "centerY" | "bottom";
export type DistributeMode = "horizontal" | "vertical";

function box(els: readonly Element[]) {
  const left = Math.min(...els.map((e) => e.x));
  const top = Math.min(...els.map((e) => e.y));
  const right = Math.max(...els.map((e) => e.x + e.width));
  const bottom = Math.max(...els.map((e) => e.y + e.height));
  return { left, top, right, bottom, width: right - left, height: bottom - top };
}

/**
 * Align the selection. With one element the reference is the slide itself;
 * with several, the reference is the selection's shared bounding box.
 */
export function alignElements(
  doc: PresentationDocument,
  pageId: string,
  elementIds: readonly string[],
  mode: AlignMode,
): PresentationDocument {
  const page = doc.pages.find((p) => p.id === pageId);
  if (!page) return doc;
  const ids = new Set(elementIds);
  const els = page.elements.filter((el) => ids.has(el.id));
  if (els.length === 0) return doc;

  const single = els.length === 1;
  const ref = single
    ? { left: 0, top: 0, right: doc.width, bottom: doc.height, width: doc.width, height: doc.height }
    : box(els);

  let next = doc;
  for (const el of els) {
    let x = el.x;
    let y = el.y;
    switch (mode) {
      case "left": x = ref.left; break;
      case "centerX": x = ref.left + (ref.width - el.width) / 2; break;
      case "right": x = ref.right - el.width; break;
      case "top": y = ref.top; break;
      case "centerY": y = ref.top + (ref.height - el.height) / 2; break;
      case "bottom": y = ref.bottom - el.height; break;
    }
    if (x !== el.x || y !== el.y) {
      next = updateElements(next, pageId, [el.id], { x: Math.round(x), y: Math.round(y) } as Partial<Element>);
    }
  }
  return next;
}

/** Equal gaps between 3+ elements along one axis, outermost two stay fixed. */
export function distributeElements(
  doc: PresentationDocument,
  pageId: string,
  elementIds: readonly string[],
  mode: DistributeMode,
): PresentationDocument {
  const page = doc.pages.find((p) => p.id === pageId);
  if (!page) return doc;
  const ids = new Set(elementIds);
  const els = page.elements.filter((el) => ids.has(el.id));
  if (els.length < 3) return doc;

  const horizontal = mode === "horizontal";
  const sorted = [...els].sort((a, b) => (horizontal ? a.x - b.x : a.y - b.y));
  const first = sorted[0]!;
  const last = sorted[sorted.length - 1]!;
  const spanStart = horizontal ? first.x : first.y;
  const spanEnd = horizontal ? last.x + last.width : last.y + last.height;
  const totalSize = sorted.reduce((sum, el) => sum + (horizontal ? el.width : el.height), 0);
  const gap = (spanEnd - spanStart - totalSize) / (sorted.length - 1);

  let next = doc;
  let cursor = spanStart;
  for (const el of sorted) {
    const target = Math.round(cursor);
    cursor += (horizontal ? el.width : el.height) + gap;
    if (horizontal ? target !== el.x : target !== el.y) {
      next = updateElements(
        next, pageId, [el.id],
        (horizontal ? { x: target } : { y: target }) as Partial<Element>,
      );
    }
  }
  return next;
}
