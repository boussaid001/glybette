import { describe, expect, it } from "vitest";
import {
  addElement,
  addPage,
  createDocument,
  duplicateElement,
  duplicatePage,
  parsePayload,
  removeElement,
  removePage,
  reorderElement,
  serializeDocument,
  updateElement,
  createHistory,
  record,
  undo,
  redo,
  canUndo,
  canRedo,
  LAYOUTS,
} from "./index";
import type { TextElement } from "./types";
import { newId } from "./types";

function sampleText(x = 100): TextElement {
  return {
    id: newId(), type: "text", x, y: 100, width: 200, height: 50,
    rotation: 0, opacity: 1, content: "hello", fontFamily: "Inter",
    fontSize: 32, fontWeight: 400, color: "#000", align: "left", lineHeight: 1.2,
  };
}

describe("document operations", () => {
  it("creates a document with one empty page", () => {
    const doc = createDocument("doc-1");
    expect(doc.pages).toHaveLength(1);
    expect(doc.width).toBe(1920);
    expect(doc.height).toBe(1080);
  });

  it("adds and updates elements immutably", () => {
    const doc = createDocument("doc-1");
    const page = doc.pages[0]!;
    const el = sampleText();
    const next = addElement(doc, page.id, el);
    expect(next.pages[0]!.elements).toHaveLength(1);
    expect(doc.pages[0]!.elements).toHaveLength(0); // original untouched

    const moved = updateElement(next, page.id, el.id, { x: 500 });
    const found = moved.pages[0]!.elements[0]!;
    expect(found.x).toBe(500);
    expect(next.pages[0]!.elements[0]!.x).toBe(100);
  });

  it("removes elements", () => {
    let doc = createDocument("d");
    const page = doc.pages[0]!;
    const el = sampleText();
    doc = addElement(doc, page.id, el);
    doc = removeElement(doc, page.id, el.id);
    expect(doc.pages[0]!.elements).toHaveLength(0);
  });

  it("reorders within z-order bounds", () => {
    let doc = createDocument("d");
    const page = doc.pages[0]!;
    const a = sampleText(1), b = sampleText(2);
    doc = addElement(doc, page.id, a);
    doc = addElement(doc, page.id, b);
    doc = reorderElement(doc, page.id, a.id, 1);
    expect(doc.pages[0]!.elements.map((e) => e.x)).toEqual([2, 1]);
    // moving the front element forward is a no-op
    doc = reorderElement(doc, page.id, a.id, 1);
    expect(doc.pages[0]!.elements.map((e) => e.x)).toEqual([2, 1]);
  });

  it("duplicates elements with a fresh id and offset", () => {
    let doc = createDocument("d");
    const page = doc.pages[0]!;
    const el = sampleText();
    doc = addElement(doc, page.id, el);
    const { doc: next, element } = duplicateElement(doc, page.id, el.id);
    expect(element!.id).not.toBe(el.id);
    expect(element!.x).toBe(el.x + 24);
    expect(next.pages[0]!.elements).toHaveLength(2);
  });

  it("manages pages: add, duplicate, remove — never below one", () => {
    let doc = createDocument("d");
    const first = doc.pages[0]!;
    const added = addPage(doc, first.id);
    doc = added.doc;
    expect(doc.pages).toHaveLength(2);
    expect(doc.pages[1]!.id).toBe(added.page.id);

    const dup = duplicatePage(doc, first.id);
    expect(dup.doc.pages).toHaveLength(3);
    expect(dup.page.id).not.toBe(first.id);

    doc = removePage(dup.doc, first.id);
    expect(doc.pages).toHaveLength(2);
    doc = removePage(doc, doc.pages[0]!.id);
    doc = removePage(doc, doc.pages[0]!.id); // last page survives
    expect(doc.pages).toHaveLength(1);
  });

  it("serializes and parses losslessly", () => {
    let doc = createDocument("d", "Demo");
    const page = doc.pages[0]!;
    doc = addElement(doc, page.id, sampleText());
    const round = parsePayload("d", "Demo", serializeDocument(doc));
    expect(round).toEqual(doc);
  });

  it("parsePayload recovers from garbage", () => {
    const round = parsePayload("d", "t", "not-json{{{");
    expect(round.pages).toHaveLength(1);
  });
});

describe("history", () => {
  it("undoes and redoes transitions", () => {
    const v1 = createDocument("d");
    const v2 = addElement(v1, v1.pages[0]!.id, sampleText());
    const v3 = addPage(v2).doc;

    let h = createHistory();
    expect(canUndo(h)).toBe(false);
    h = record(h, v1);
    h = record(h, v2);
    expect(canUndo(h)).toBe(true);

    const u1 = undo(h, v3)!;
    expect(u1.doc).toBe(v2);
    expect(canRedo(u1.history)).toBe(true);

    const u2 = undo(u1.history, u1.doc)!;
    expect(u2.doc).toBe(v1);

    const r1 = redo(u2.history, u2.doc)!;
    expect(r1.doc).toBe(v2);
  });

  it("recording clears the redo branch", () => {
    const v1 = createDocument("d");
    const v2 = addPage(v1).doc;
    let h = record(createHistory(), v1);
    const u = undo(h, v2)!;
    h = record(u.history, v1);
    expect(canRedo(h)).toBe(false);
  });
});

describe("layouts", () => {
  it("all layouts build valid fresh pages", () => {
    expect(LAYOUTS.length).toBeGreaterThanOrEqual(8);
    for (const layout of LAYOUTS) {
      const a = layout.build();
      const b = layout.build();
      expect(a.elements.length).toBeGreaterThan(0);
      expect(a.id).not.toBe(b.id); // fresh ids each time
    }
  });

  it("layouts use valid element types only", () => {
    for (const layout of LAYOUTS) {
      for (const el of layout.build().elements) {
        expect(["text", "shape", "image"]).toContain(el.type);
      }
    }
  });
});
