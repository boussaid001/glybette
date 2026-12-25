/**
 * Immutable document operations. Every function returns a new document —
 * callers never mutate. These are the verbs of the editor: the store, the
 * history stack and the autosave pipeline all speak in operations.
 */
import type {
  Element,
  PresentationDocument,
  SlidePage,
} from "./types";
import { newId, PRESENTATION_HEIGHT, PRESENTATION_WIDTH } from "./types";

export function createDocument(
  id: string,
  title = "Untitled presentation",
): PresentationDocument {
  return {
    id,
    title,
    width: PRESENTATION_WIDTH,
    height: PRESENTATION_HEIGHT,
    pages: [createPage()],
  };
}

export function createPage(background = "#ffffff"): SlidePage {
  return { id: newId(), background, elements: [] };
}

function replacePage(
  doc: PresentationDocument,
  pageId: string,
  fn: (page: SlidePage) => SlidePage,
): PresentationDocument {
  return {
    ...doc,
    pages: doc.pages.map((p) => (p.id === pageId ? fn(p) : p)),
  };
}

export function renameDocument(
  doc: PresentationDocument,
  title: string,
): PresentationDocument {
  return { ...doc, title };
}

// ---- pages ----

export function addPage(
  doc: PresentationDocument,
  afterPageId?: string,
): { doc: PresentationDocument; page: SlidePage } {
  const page = createPage();
  const index = afterPageId
    ? doc.pages.findIndex((p) => p.id === afterPageId)
    : doc.pages.length - 1;
  const pages = [...doc.pages];
  pages.splice(index + 1, 0, page);
  return { doc: { ...doc, pages }, page };
}

export function insertPage(
  doc: PresentationDocument,
  page: SlidePage,
  afterPageId?: string,
): PresentationDocument {
  const index = afterPageId
    ? doc.pages.findIndex((p) => p.id === afterPageId)
    : doc.pages.length - 1;
  const pages = [...doc.pages];
  pages.splice(index + 1, 0, page);
  return { ...doc, pages };
}

export function duplicatePage(
  doc: PresentationDocument,
  pageId: string,
): { doc: PresentationDocument; page: SlidePage } {
  const source = doc.pages.find((p) => p.id === pageId);
  if (!source) return { doc, page: doc.pages[0]! };
  const copy: SlidePage = {
    ...source,
    id: newId(),
    elements: source.elements.map((el) => ({ ...el, id: newId() })),
  };
  return { doc: insertPage(doc, copy, pageId), page: copy };
}

/** Removing the last page is a no-op — a deck always has at least one page. */
export function removePage(
  doc: PresentationDocument,
  pageId: string,
): PresentationDocument {
  if (doc.pages.length <= 1) return doc;
  return { ...doc, pages: doc.pages.filter((p) => p.id !== pageId) };
}

export function setPageBackground(
  doc: PresentationDocument,
  pageId: string,
  background: string,
): PresentationDocument {
  return replacePage(doc, pageId, (p) => ({ ...p, background }));
}

/** Gradient overrides the flat fill when present; clearing restores it. */
export function setPageGradient(
  doc: PresentationDocument,
  pageId: string,
  gradient: { readonly from: string; readonly to: string; readonly angle: number } | undefined,
): PresentationDocument {
  return replacePage(doc, pageId, (p) => {
    if (!gradient) {
      const { backgroundGradient: _dropped, ...rest } = p;
      return rest;
    }
    return { ...p, backgroundGradient: gradient };
  });
}

// ---- elements ----

export function addElement(
  doc: PresentationDocument,
  pageId: string,
  element: Element,
): PresentationDocument {
  return replacePage(doc, pageId, (p) => ({
    ...p,
    elements: [...p.elements, element],
  }));
}

export function updateElement(
  doc: PresentationDocument,
  pageId: string,
  elementId: string,
  patch: Partial<Element>,
): PresentationDocument {
  return replacePage(doc, pageId, (p) => ({
    ...p,
    elements: p.elements.map((el) =>
      el.id === elementId ? ({ ...el, ...patch } as Element) : el,
    ),
  }));
}

export function removeElement(
  doc: PresentationDocument,
  pageId: string,
  elementId: string,
): PresentationDocument {
  return replacePage(doc, pageId, (p) => ({
    ...p,
    elements: p.elements.filter((el) => el.id !== elementId),
  }));
}

/** Move within z-order: direction +1 = forward (up the list), -1 = backward. */
export function reorderElement(
  doc: PresentationDocument,
  pageId: string,
  elementId: string,
  direction: 1 | -1,
): PresentationDocument {
  return replacePage(doc, pageId, (p) => {
    const index = p.elements.findIndex((el) => el.id === elementId);
    const target = index + direction;
    if (index < 0 || target < 0 || target >= p.elements.length) return p;
    const elements = [...p.elements];
    const [el] = elements.splice(index, 1);
    elements.splice(target, 0, el!);
    return { ...p, elements };
  });
}

export function duplicateElement(
  doc: PresentationDocument,
  pageId: string,
  elementId: string,
): { doc: PresentationDocument; element: Element | undefined } {
  const page = doc.pages.find((p) => p.id === pageId);
  const source = page?.elements.find((el) => el.id === elementId);
  if (!page || !source) return { doc, element: undefined };
  const copy = { ...source, id: newId(), x: source.x + 24, y: source.y + 24 } as Element;
  return { doc: addElement(doc, pageId, copy), element: copy };
}

export function findElement(
  doc: PresentationDocument,
  pageId: string,
  elementId: string,
): Element | undefined {
  return doc.pages
    .find((p) => p.id === pageId)
    ?.elements.find((el) => el.id === elementId);
}

// ---- serialization ----

export function serializeDocument(doc: PresentationDocument): string {
  return JSON.stringify({
    v: 2,
    width: doc.width,
    height: doc.height,
    pages: doc.pages,
  });
}

export function parsePayload(
  id: string,
  title: string,
  data: string,
  fallbackWidth = PRESENTATION_WIDTH,
  fallbackHeight = PRESENTATION_HEIGHT,
): PresentationDocument {
  try {
    const payload = JSON.parse(data) as {
      width?: number;
      height?: number;
      pages?: SlidePage[];
    };
    if (!Array.isArray(payload.pages) || payload.pages.length === 0) {
      return createDocument(id, title);
    }
    return {
      id,
      title,
      width: payload.width ?? fallbackWidth,
      height: payload.height ?? fallbackHeight,
      pages: payload.pages,
    };
  } catch {
    return createDocument(id, title);
  }
}

// ---- multi-element ops (phase A) ----

/** Apply the same patch to several elements in one immutable pass. */
export function updateElements(
  doc: PresentationDocument,
  pageId: string,
  elementIds: readonly string[],
  patch: Partial<Element>,
): PresentationDocument {
  const ids = new Set(elementIds);
  return replacePage(doc, pageId, (p) => ({
    ...p,
    elements: p.elements.map((el) => (ids.has(el.id) ? ({ ...el, ...patch } as Element) : el)),
  }));
}

export function removeElements(
  doc: PresentationDocument,
  pageId: string,
  elementIds: readonly string[],
): PresentationDocument {
  const ids = new Set(elementIds);
  return replacePage(doc, pageId, (p) => ({
    ...p,
    elements: p.elements.filter((el) => !ids.has(el.id)),
  }));
}

/** Duplicate a set of elements; copies land offset and keep group structure. */
export function duplicateElements(
  doc: PresentationDocument,
  pageId: string,
  elementIds: readonly string[],
): { doc: PresentationDocument; copies: Element[] } {
  const page = doc.pages.find((p) => p.id === pageId);
  if (!page) return { doc, copies: [] };
  const ids = new Set(elementIds);
  const groupMap = new Map<string, string>();
  const copies: Element[] = page.elements
    .filter((el) => ids.has(el.id))
    .map((el) => {
      let groupId = el.groupId;
      if (groupId) {
        if (!groupMap.has(groupId)) groupMap.set(groupId, newId());
        groupId = groupMap.get(groupId);
      }
      return { ...el, id: newId(), x: el.x + 24, y: el.y + 24, groupId } as Element;
    });
  if (copies.length === 0) return { doc, copies };
  return {
    doc: replacePage(doc, pageId, (p) => ({ ...p, elements: [...p.elements, ...copies] })),
    copies,
  };
}

/** Z-order extremes: "front" = end of array, "back" = start. */
export function reorderElementTo(
  doc: PresentationDocument,
  pageId: string,
  elementId: string,
  position: "front" | "back",
): PresentationDocument {
  return replacePage(doc, pageId, (p) => {
    const index = p.elements.findIndex((el) => el.id === elementId);
    if (index < 0) return p;
    const elements = [...p.elements];
    const [el] = elements.splice(index, 1);
    if (position === "front") elements.push(el!);
    else elements.unshift(el!);
    return { ...p, elements };
  });
}

/** Assign a fresh groupId to the given elements (2+). */
export function groupElements(
  doc: PresentationDocument,
  pageId: string,
  elementIds: readonly string[],
): PresentationDocument {
  if (elementIds.length < 2) return doc;
  return updateElements(doc, pageId, elementIds, { groupId: newId() } as Partial<Element>);
}

/** Remove groupId from every member of the groups these elements belong to. */
export function ungroupElements(
  doc: PresentationDocument,
  pageId: string,
  elementIds: readonly string[],
): PresentationDocument {
  const page = doc.pages.find((p) => p.id === pageId);
  if (!page) return doc;
  const ids = new Set(elementIds);
  const groups = new Set(
    page.elements.filter((el) => ids.has(el.id) && el.groupId).map((el) => el.groupId),
  );
  if (groups.size === 0) return doc;
  return replacePage(doc, pageId, (p) => ({
    ...p,
    elements: p.elements.map((el) => {
      if (!el.groupId || !groups.has(el.groupId)) return el;
      const { groupId: _drop, ...rest } = el;
      return rest as Element;
    }),
  }));
}

/** Expand a selection to cover every member of any touched group. */
export function expandToGroups(page: SlidePage, elementIds: readonly string[]): string[] {
  const ids = new Set(elementIds);
  const groups = new Set(
    page.elements.filter((el) => ids.has(el.id) && el.groupId).map((el) => el.groupId),
  );
  if (groups.size === 0) return [...ids];
  return page.elements
    .filter((el) => ids.has(el.id) || (el.groupId !== undefined && groups.has(el.groupId)))
    .map((el) => el.id);
}

// ---- page metadata ops ----

export function setPageNotes(
  doc: PresentationDocument,
  pageId: string,
  notes: string,
): PresentationDocument {
  return replacePage(doc, pageId, (p) => ({ ...p, notes }));
}

/** Transition into this page during playback. */
export function setPageTransition(
  doc: PresentationDocument,
  pageId: string,
  transition: { readonly type: "none" | "fade" | "slide" | "zoom" | "wipe"; readonly durationMs: number } | undefined,
): PresentationDocument {
  return replacePage(doc, pageId, (p) => {
    if (!transition) {
      const { transition: _dropped, ...rest } = p;
      return rest;
    }
    return { ...p, transition };
  });
}

/** Autoplay dwell time for this page. */
export function setPageDuration(
  doc: PresentationDocument,
  pageId: string,
  durationMs: number | undefined,
): PresentationDocument {
  return replacePage(doc, pageId, (p) => {
    if (durationMs === undefined) {
      const { durationMs: _dropped, ...rest } = p;
      return rest;
    }
    return { ...p, durationMs };
  });
}

export function movePage(
  doc: PresentationDocument,
  pageId: string,
  toIndex: number,
): PresentationDocument {
  const index = doc.pages.findIndex((p) => p.id === pageId);
  if (index < 0) return doc;
  const pages = [...doc.pages];
  const [page] = pages.splice(index, 1);
  pages.splice(Math.max(0, Math.min(toIndex, pages.length)), 0, page!);
  return { ...doc, pages };
}

/** Scale the whole document to new dimensions — every element scales proportionally. */
export function resizeDocument(
  doc: PresentationDocument,
  width: number,
  height: number,
): PresentationDocument {
  const sx = width / doc.width;
  const sy = height / doc.height;
  const scale = (n: number, s: number) => Math.max(1, Math.round(n * s));
  return {
    ...doc,
    width,
    height,
    pages: doc.pages.map((p) => ({
      ...p,
      elements: p.elements.map((el) => {
        const next = {
          ...el,
          x: Math.round(el.x * sx),
          y: Math.round(el.y * sy),
          width: scale(el.width, sx),
          height: scale(el.height, sy),
        } as Element;
        if (next.type === "text") {
          // text scales with the gentler axis so type never overflows unexpectedly
          const factor = Math.min(sx, sy);
          return { ...next, fontSize: Math.max(6, Math.round((el as typeof next).fontSize * factor)) } as Element;
        }
        return next;
      }),
    })),
  };
}
