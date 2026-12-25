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
