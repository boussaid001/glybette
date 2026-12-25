import { describe, expect, it } from "vitest";
import { applyPatch, diffDocs } from "./sync";
import { addElement, createDocument, createPage, insertPage, removeElement, updateElement } from "./operations";
import type { ShapeElement } from "./types";

const rect = (id: string, x = 0): ShapeElement => ({
  id, type: "shape", shapeKind: "rect", x, y: 0, width: 100, height: 100,
  rotation: 0, opacity: 1, fill: "#fff", stroke: "transparent", strokeWidth: 0, cornerRadius: 0,
});

function baseDoc() {
  let doc = createDocument("d1", "Deck");
  doc = { ...doc, pages: [{ ...doc.pages[0]!, id: "p1" }] };
  return doc;
}

describe("diffDocs", () => {
  it("returns null when nothing changed", () => {
    const doc = baseDoc();
    expect(diffDocs(doc, doc)).toBeNull();
  });

  it("captures element upserts by id", () => {
    const prev = baseDoc();
    const next = addElement(prev, "p1", rect("e1"));
    const patch = diffDocs(prev, next)!;
    expect(patch.upsertElements).toHaveLength(1);
    expect(patch.upsertElements[0]!.pageId).toBe("p1");
    expect(patch.upsertElements[0]!.elements[0]!.id).toBe("e1");
  });

  it("captures element removal", () => {
    const withEl = addElement(baseDoc(), "p1", rect("e1"));
    const next = removeElement(withEl, "p1", "e1");
    const patch = diffDocs(withEl, next)!;
    expect(patch.removeElements[0]!.ids).toContain("e1");
  });

  it("captures new pages and title changes", () => {
    const prev = baseDoc();
    let next = insertPage(prev, createPage(), "p1");
    next = { ...next, title: "Renamed" };
    const patch = diffDocs(prev, next)!;
    expect(patch.upsertPages.length).toBe(1);
    expect(patch.title).toBe("Renamed");
  });
});

describe("applyPatch", () => {
  it("applies element upserts without disturbing others", () => {
    const docA = addElement(baseDoc(), "p1", rect("e1", 0));
    // editor B moves a different element on the same page
    const docB = addElement(docA, "p1", rect("e2", 50));
    // patch from A moving e1
    const docA2 = updateElement(docA, "p1", "e1", { x: 999 });
    const patch = diffDocs(docA, docA2)!;
    const merged = applyPatch(docB, patch);
    const page = merged.pages[0]!;
    const e1 = page.elements.find((e) => e.id === "e1")!;
    const e2 = page.elements.find((e) => e.id === "e2")!;
    expect(e1.x).toBe(999);
    expect(e2.x).toBe(50); // B's element untouched
  });

  it("round-trips: applying the diff reproduces the next state for non-conflicting paths", () => {
    const prev = baseDoc();
    const next = addElement(prev, "p1", rect("e1"));
    const patch = diffDocs(prev, next)!;
    const merged = applyPatch(prev, patch);
    expect(merged.pages[0]!.elements).toHaveLength(1);
  });

  it("element merge survives when both editors edit different elements concurrently", () => {
    const base = baseDoc();
    const withTwo = addElement(addElement(base, "p1", rect("e1", 0)), "p1", rect("e2", 0));
    // editor A edits e1, editor B edits e2 — both diff against the same base
    const aNext = updateElement(withTwo, "p1", "e1", { x: 100 });
    const bNext = updateElement(withTwo, "p1", "e2", { x: 200 });
    const patchA = diffDocs(withTwo, aNext)!;
    const patchB = diffDocs(withTwo, bNext)!;
    const merged = applyPatch(applyPatch(withTwo, patchA), patchB);
    const page = merged.pages[0]!;
    expect(page.elements.find((e) => e.id === "e1")!.x).toBe(100);
    expect(page.elements.find((e) => e.id === "e2")!.x).toBe(200);
  });

  it("removes pages and reorders", () => {
    let doc = insertPage(baseDoc(), { ...createPage(), id: "p2" }, "p1");
    const next = { ...doc, pages: [doc.pages[1]!, doc.pages[0]!] };
    const patch = diffDocs(doc, next)!;
    expect(patch.reorderPages).toEqual(["p2", "p1"]);
    const merged = applyPatch(doc, patch);
    expect(merged.pages.map((p) => p.id)).toEqual(["p2", "p1"]);
  });
});
