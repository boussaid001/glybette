/**
 * Document diff/patch — the operation-sync foundation for multiplayer.
 * Because every mutation is an immutable transform, the op never needs
 * names: diffing before/after yields an element-granular patch that ANY
 * mutation produces, present and future. Patches merge element-wise, so
 * two editors touching different elements never conflict; the same element
 * is last-write-wins, which is the right semantic for discrete slide objects.
 */
import type { Element, PresentationDocument, SlidePage } from "./types";

export type DocPatch = {
  /** Full replace of elements, keyed by id, per page. */
  readonly upsertElements: readonly { readonly pageId: string; readonly elements: readonly Element[] }[];
  readonly removeElements: readonly { readonly pageId: string; readonly ids: readonly string[] }[];
  /** Pages added or with changed props (background/notes/transition/etc). */
  readonly upsertPages: readonly SlidePage[];
  readonly removePages: readonly string[];
  /** Full element list replacement when z-order changed without content change. */
  readonly reorderPages: readonly string[] | null;
  readonly title?: string;
};

const elKey = (el: Element) => JSON.stringify(el);
const pageKeyWithoutElements = (p: SlidePage) =>
  JSON.stringify({ ...p, elements: [] });

/** Structural diff — null when nothing meaningful changed. */
export function diffDocs(prev: PresentationDocument, next: PresentationDocument): DocPatch | null {
  const upsertElements: { pageId: string; elements: Element[] }[] = [];
  const removeElements: { pageId: string; ids: string[] }[] = [];
  const upsertPages: SlidePage[] = [];
  const removePages: string[] = [];
  let reorderPages: string[] | null = null;

  const prevPages = new Map(prev.pages.map((p) => [p.id, p]));
  const nextPages = new Map(next.pages.map((p) => [p.id, p]));

  for (const page of next.pages) {
    const before = prevPages.get(page.id);
    if (!before) {
      upsertPages.push(page);
      continue;
    }
    // page-level props changed?
    if (pageKeyWithoutElements(before) !== pageKeyWithoutElements(page)) {
      upsertPages.push(page);
    }
    // element-level diff
    const beforeEls = new Map(before.elements.map((e) => [e.id, e]));
    const afterEls = new Map(page.elements.map((e) => [e.id, e]));
    const upserts: Element[] = [];
    for (const el of page.elements) {
      const old = beforeEls.get(el.id);
      if (!old || elKey(old) !== elKey(el)) upserts.push(el);
    }
    if (upserts.length) upsertElements.push({ pageId: page.id, elements: upserts });
    const removed = before.elements.filter((e) => !afterEls.has(e.id)).map((e) => e.id);
    if (removed.length) removeElements.push({ pageId: page.id, ids: removed });
    // pure reorder: same elements, different order, no content changes
    if (
      !upserts.length &&
      !removed.length &&
      before.elements.map((e) => e.id).join() !== page.elements.map((e) => e.id).join()
    ) {
      upsertElements.push({ pageId: page.id, elements: [...page.elements] });
    }
  }
  for (const page of prev.pages) {
    if (!nextPages.has(page.id)) removePages.push(page.id);
  }
  if (prev.pages.map((p) => p.id).join() !== next.pages.map((p) => p.id).join()) {
    reorderPages = next.pages.map((p) => p.id);
  }

  const title = prev.title !== next.title ? next.title : undefined;
  const empty =
    !upsertElements.length && !removeElements.length && !upsertPages.length &&
    !removePages.length && !reorderPages && title === undefined;
  if (empty) return null;
  return {
    upsertElements, removeElements, upsertPages, removePages, reorderPages,
    ...(title !== undefined ? { title } : {}),
  };
}

/** Merge a patch into a document — element-granular, order-preserving. */
export function applyPatch(doc: PresentationDocument, patch: DocPatch): PresentationDocument {
  let pages = doc.pages.map((page): SlidePage => {
    const upsert = patch.upsertElements.find((u) => u.pageId === page.id);
    const removal = patch.removeElements.find((r) => r.pageId === page.id);
    if (!upsert && !removal) return page;
    let elements = [...page.elements];
    if (removal) {
      const dead = new Set(removal.ids);
      elements = elements.filter((e) => !dead.has(e.id));
    }
    if (upsert) {
      const byId = new Map(upsert.elements.map((e) => [e.id, e]));
      const seen = new Set<string>();
      elements = elements.map((e) => {
        const replacement = byId.get(e.id);
        if (replacement) {
          seen.add(e.id);
          return replacement;
        }
        return e;
      });
      // brand-new elements append at the end (top of z-order)
      for (const el of upsert.elements) {
        if (!seen.has(el.id) && !page.elements.some((e) => e.id === el.id)) {
          elements.push(el);
        }
      }
    }
    return { ...page, elements };
  });

  // page upserts: full replace when present, insert when new
  for (const up of patch.upsertPages) {
    const index = pages.findIndex((p) => p.id === up.id);
    if (index >= 0) {
      // preserve locally merged elements if the upsert carries stale ones:
      // element patches win over the page copy for elements that were both merged
      pages = pages.map((p, i) => (i === index ? { ...up, elements: mergeElements(p.elements, up.elements) } : p));
    } else {
      pages = [...pages, up];
    }
  }
  if (patch.removePages.length) {
    const dead = new Set(patch.removePages);
    pages = pages.filter((p) => !dead.has(p.id));
  }
  if (patch.reorderPages) {
    const byId = new Map(pages.map((p) => [p.id, p]));
    const ordered: SlidePage[] = [];
    for (const id of patch.reorderPages) {
      const page = byId.get(id);
      if (page) ordered.push(page);
    }
    // pages the reorder doesn't know about (added locally since) keep their relative place at the end
    for (const p of pages) {
      if (!patch.reorderPages.includes(p.id)) ordered.push(p);
    }
    pages = ordered;
  }
  return {
    ...doc,
    pages,
    ...(patch.title !== undefined ? { title: patch.title } : {}),
  };
}

function mergeElements(local: readonly Element[], incoming: readonly Element[]): readonly Element[] {
  // incoming wins for ids it carries; local-only elements survive (they were
  // merged by an element patch the incoming page copy predates)
  const incomingIds = new Set(incoming.map((e) => e.id));
  const survivors = local.filter((e) => !incomingIds.has(e.id));
  return [...incoming, ...survivors];
}
