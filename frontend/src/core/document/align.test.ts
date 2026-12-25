import { describe, expect, it } from "vitest";
import {
  addElement,
  alignElements,
  computeSnap,
  createDocument,
  createPage,
  distributeElements,
  duplicateElements,
  groupElements,
  expandToGroups,
  movePage,
  reorderElementTo,
  resizeDocument,
  ungroupElements,
} from "./index";
import type { ShapeElement } from "./types";
import { insertPage, newId } from "./index";

function rect(x: number, y: number, w = 100, h = 100): ShapeElement {
  return {
    id: newId(), type: "shape", shapeKind: "rect",
    x, y, width: w, height: h, rotation: 0, opacity: 1,
    fill: "#000", stroke: "", strokeWidth: 0, cornerRadius: 0,
  };
}

function docWith(...els: ShapeElement[]) {
  let doc = createDocument("d1", "t");
  const pageId = doc.pages[0]!.id;
  for (const el of els) doc = addElement(doc, pageId, el);
  return { doc, pageId };
}

describe("align", () => {
  it("centers a single element on the slide", () => {
    const el = rect(0, 0, 100, 100);
    const { doc, pageId } = docWith(el);
    const next = alignElements(doc, pageId, [el.id], "centerX");
    const moved = next.pages[0]!.elements[0]!;
    expect(moved.x).toBe((1920 - 100) / 2);
  });

  it("aligns two elements left to their shared box", () => {
    const a = rect(100, 0);
    const b = rect(300, 0);
    const { doc, pageId } = docWith(a, b);
    const next = alignElements(doc, pageId, [a.id, b.id], "left");
    const xs = next.pages[0]!.elements.map((e) => e.x);
    expect(xs).toEqual([100, 100]);
  });

  it("distributes three elements with equal gaps", () => {
    const a = rect(0, 0, 100, 100);
    const b = rect(500, 0, 100, 100);
    const c = rect(900, 0, 100, 100);
    const { doc, pageId } = docWith(a, b, c);
    const next = distributeElements(doc, pageId, [a.id, b.id, c.id], "horizontal");
    const mid = next.pages[0]!.elements.find((e) => e.id === b.id)!;
    // span 0..1000, sizes 300 total, gaps (1000-300)/2=350 → b.x = 100+350=450
    expect(mid.x).toBe(450);
  });
});

describe("groups", () => {
  it("groups then ungroups round-trip", () => {
    const a = rect(0, 0);
    const b = rect(200, 0);
    const { doc, pageId } = docWith(a, b);
    const grouped = groupElements(doc, pageId, [a.id, b.id]);
    const members = grouped.pages[0]!.elements;
    expect(members[0]!.groupId).toBeTruthy();
    expect(members[0]!.groupId).toBe(members[1]!.groupId);
    const ungrouped = ungroupElements(grouped, pageId, [a.id]);
    expect(ungrouped.pages[0]!.elements.every((e) => !e.groupId)).toBe(true);
  });

  it("expandToGroups pulls in sibling members", () => {
    const a = rect(0, 0);
    const b = rect(200, 0);
    const { doc, pageId } = docWith(a, b);
    const grouped = groupElements(doc, pageId, [a.id, b.id]);
    const expanded = expandToGroups(grouped.pages[0]!, [a.id]);
    expect(expanded.sort()).toEqual([a.id, b.id].sort());
  });
});

describe("duplicateElements", () => {
  it("copies keep group membership structure", () => {
    const a = rect(0, 0);
    const b = rect(200, 0);
    const { doc, pageId } = docWith(a, b);
    const grouped = groupElements(doc, pageId, [a.id, b.id]);
    const { copies } = duplicateElements(grouped, pageId, [a.id, b.id]);
    expect(copies).toHaveLength(2);
    expect(copies[0]!.groupId).toBeTruthy();
    expect(copies[0]!.groupId).toBe(copies[1]!.groupId);
    expect(copies[0]!.x).toBe(24);
  });
});

describe("z-order extremes", () => {
  it("to-front moves element to array end", () => {
    const a = rect(0, 0);
    const b = rect(50, 0);
    const { doc, pageId } = docWith(a, b);
    const next = reorderElementTo(doc, pageId, a.id, "front");
    expect(next.pages[0]!.elements[1]!.id).toBe(a.id);
  });
});

describe("movePage", () => {
  it("reorders pages", () => {
    let doc = createDocument("d", "t");
    doc = insertPage(doc, createPage(), doc.pages[0]!.id);
    doc = insertPage(doc, createPage(), doc.pages[1]!.id);
    const firstId = doc.pages[0]!.id;
    const next = movePage(doc, firstId, 2);
    expect(next.pages[2]!.id).toBe(firstId);
  });
});

describe("resizeDocument", () => {
  it("scales geometry proportionally", () => {
    const el = rect(960, 540, 200, 100);
    const { doc } = docWith(el);
    const next = resizeDocument(doc, 960, 540);
    const scaled = next.pages[0]!.elements[0]!;
    expect(scaled.x).toBe(480);
    expect(scaled.y).toBe(270);
    expect(scaled.width).toBe(100);
    expect(scaled.height).toBe(50);
  });
});

describe("computeSnap", () => {
  it("snaps to slide center within threshold", () => {
    // moving box center is 4 units off the 960 center (x 906 + half 50 = 956)
    const snap = computeSnap({ x: 906, y: 0, width: 100, height: 100 }, [], 1920, 1080);
    expect(snap.dx).toBe(4);
    expect(snap.verticals).toEqual([960]);
  });

  it("snaps to another element edge", () => {
    const snap = computeSnap(
      { x: 203, y: 500, width: 100, height: 100 },
      [{ x: 100, y: 100, width: 100, height: 100 }],
      1920, 1080,
    );
    // moving left edge 203 vs static right edge 200 → delta -3
    expect(snap.dx).toBe(-3);
  });

  it("returns zero when nothing is close", () => {
    const snap = computeSnap({ x: 400, y: 400, width: 100, height: 100 }, [], 1920, 1080);
    expect(snap.dx).toBe(0);
    expect(snap.dy).toBe(0);
  });
});
