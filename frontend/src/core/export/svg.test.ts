import { describe, expect, it } from "vitest";
import { pageToSvg } from "./svg";
import type { ShapeElement, SlidePage, TextElement } from "../document/types";

const base: SlidePage = {
  id: "p1",
  background: "#ffffff",
  elements: [],
};

const rect: ShapeElement = {
  id: "s1", type: "shape", shapeKind: "rect",
  x: 10, y: 20, width: 100, height: 50, rotation: 0, opacity: 1,
  fill: "#ff0000", stroke: "#000000", strokeWidth: 0, cornerRadius: 8,
};

const text: TextElement = {
  id: "t1", type: "text", content: "Hello\nWorld",
  x: 0, y: 0, width: 200, height: 80, rotation: 0, opacity: 1,
  fontFamily: "Inter", fontSize: 32, fontWeight: 700, color: "#111111",
  align: "center", lineHeight: 1.2,
};

describe("pageToSvg", () => {
  it("renders the flat background as a full-bleed rect", () => {
    const { svg } = pageToSvg(base, 1920, 1080);
    expect(svg).toContain('width="1920"');
    expect(svg).toContain('fill="#ffffff"');
  });

  it("renders gradient backgrounds as vector linearGradient", () => {
    const page = { ...base, backgroundGradient: { from: "#ff0000", to: "#0000ff", angle: 90 } };
    const { svg, dropped } = pageToSvg(page, 100, 100);
    expect(svg).toContain("linearGradient");
    expect(svg).toContain('stop-color="#ff0000"');
    expect(dropped).toEqual([]);
  });

  it("serializes shapes centered-rotated like the canvas", () => {
    const { svg } = pageToSvg({ ...base, elements: [rect] }, 500, 500);
    expect(svg).toContain('rx="8"');
    expect(svg).toContain('fill="#ff0000"');
    expect(svg).toContain("translate(60 45)"); // x+w/2, y+h/2
  });

  it("serializes multiline text as tspans with correct line pitch", () => {
    const { svg } = pageToSvg({ ...base, elements: [text] }, 500, 500);
    expect(svg).toContain("Hello");
    expect(svg).toContain("World");
    expect(svg).toContain('dy="0"');
    expect(svg).toContain(`dy="${32 * 1.2}"`);
    expect(svg).toContain('text-anchor="middle"');
  });

  it("escapes XML entities in text content", () => {
    const evil = { ...text, content: "a<b>&\"c" };
    const { svg } = pageToSvg({ ...base, elements: [evil] }, 100, 100);
    expect(svg).toContain("a&lt;b&gt;&amp;&quot;c");
    expect(svg).not.toContain("a<b>");
  });

  it("reports unsupported element types as dropped", () => {
    const chart = {
      id: "c1", type: "chart", chartType: "bar", x: 0, y: 0, width: 10, height: 10,
      rotation: 0, opacity: 1, labels: [], values: [], colors: [],
    } as const;
    const { dropped } = pageToSvg({ ...base, elements: [chart as never] }, 100, 100);
    expect(dropped).toEqual(["chart"]);
  });

  it("produces scannable qr modules for qr elements", () => {
    const qr = {
      id: "q1", type: "qr", content: "https://glybette.com", x: 0, y: 0,
      width: 200, height: 200, rotation: 0, opacity: 1,
      foreground: "#000000", background: "#ffffff",
    } as const;
    const { svg, dropped } = pageToSvg({ ...base, elements: [qr as never] }, 100, 100);
    expect(dropped).toEqual([]);
    expect(svg).toContain('fill="#000000"');
    expect((svg.match(/<rect x=/g) ?? []).length).toBeGreaterThan(50);
  });
});
