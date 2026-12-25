/**
 * Designed slide layouts as pure data. Each factory produces a fresh page
 * (fresh ids) with composable elements at 1920×1080 reference units.
 * Inserting a layout never mutates shared state — factories build anew.
 */
import type {
  ShapeElement,
  SlidePage,
  TextElement,
} from "./types";
import { newId } from "./types";

const W = 1920;
const H = 1080;
const FONT_DISPLAY = "Space Grotesk";
const FONT_BODY = "Inter";
const INK = "#17171c";
const MUTED = "#6b6b76";
const ACCENT = "#a3c400";

function text(
  x: number,
  y: number,
  width: number,
  height: number,
  content: string,
  fontSize: number,
  fontWeight: number,
  color = INK,
  align: "left" | "center" | "right" = "left",
  fontFamily = FONT_DISPLAY,
): TextElement {
  return {
    id: newId(), type: "text", x, y, width, height, rotation: 0, opacity: 1,
    content, fontFamily, fontSize, fontWeight, color, align, lineHeight: 1.15,
  };
}

function shape(
  shapeKind: ShapeElement["shapeKind"],
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  cornerRadius = 0,
): ShapeElement {
  return {
    id: newId(), type: "shape", shapeKind, x, y, width, height,
    rotation: 0, opacity: 1, fill, stroke: "transparent", strokeWidth: 0, cornerRadius,
  };
}

function page(background: string, elements: SlidePage["elements"]): SlidePage {
  return { id: newId(), background, elements };
}

export type Layout = {
  readonly id: string;
  readonly name: string;
  readonly family?: string;
  readonly build: () => SlidePage;
};

export const LAYOUTS: readonly Layout[] = [
  {
    id: "title",
    name: "Title slide",
    build: () => page("#f6f4ee", [
      shape("rect", 0, H - 220, W, 220, INK),
      shape("rect", 160, 208, 96, 14, ACCENT, 7),
      text(160, 320, 1280, 300, "Your big idea,\nbeautifully told", 118, 700, INK),
      text(160, 660, 900, 60, "A subtitle that frames the story in one line", 34, 400, MUTED, "left", FONT_BODY),
      text(160, H - 168, 800, 44, "Presented by Your Name", 26, 500, "#f6f4ee", "left", FONT_BODY),
      text(W - 460, H - 168, 300, 44, "2026", 26, 600, "#f6f4ee", "right", FONT_BODY),
    ]),
  },
  {
    id: "section",
    name: "Section header",
    build: () => page(INK, [
      shape("ellipse", W - 420, -260, 640, 640, "#26262e"),
      text(160, 380, 200, 90, "01", 96, 700, ACCENT),
      text(160, 500, 1200, 160, "The section title", 92, 700, "#f6f4ee"),
      shape("rect", 160, 700, 140, 10, ACCENT, 5),
    ]),
  },
  {
    id: "bullets",
    name: "Key points",
    build: () => page("#f6f4ee", [
      text(140, 120, 1100, 120, "What matters today", 72, 700, INK),
      shape("rect", 140, 250, 80, 10, ACCENT, 5),
      ...[0, 1, 2].flatMap((i) => [
        shape("ellipse", 148, 356 + i * 190, 26, 26, ACCENT),
        text(220, 340 + i * 190, 1200, 80,
          ["First point, stated as a clear headline",
           "Second point with the evidence behind it",
           "Third point that lands the conclusion"][i]!, 42, 600, INK),
        text(220, 415 + i * 190, 1200, 60,
          "One supporting line in a quieter voice, keeping the slide breathable.", 27, 400, MUTED, "left", FONT_BODY),
      ]),
    ]),
  },
  {
    id: "split",
    name: "Image + text",
    build: () => page("#ffffff", [
      shape("rect", 0, 0, W / 2, H, "#e8e4da"),
      shape("rect", W / 2 + 130, 300, 120, 12, ACCENT, 6),
      text(W / 2 + 130, 360, 700, 180, "Half the slide\nfor the story", 76, 700, INK),
      text(W / 2 + 130, 620, 640, 200,
        "Use the right column for the narrative and let the left carry a strong visual. Balance is what makes this layout feel calm.",
        30, 400, MUTED, "left", FONT_BODY),
    ]),
  },
  {
    id: "bignumber",
    name: "Big number",
    build: () => page("#f6f4ee", [
      shape("ellipse", -240, H - 420, 520, 520, "#eae7de"),
      text(140, 200, 1400, 320, "87%", 260, 700, INK),
      shape("rect", 150, 560, 110, 12, ACCENT, 6),
      text(150, 620, 1100, 90, "The metric that proves the point", 48, 600, INK),
      text(150, 720, 1000, 70, "Context in a single sentence — where the number comes from and why it matters.",
        28, 400, MUTED, "left", FONT_BODY),
    ]),
  },
  {
    id: "quote",
    name: "Quote",
    build: () => page(INK, [
      text(200, 180, 200, 200, "“", 200, 700, ACCENT),
      text(260, 400, 1400, 260, "Design is not just what it looks like — design is how it works.",
        64, 600, "#f6f4ee", "center"),
      text(260, 700, 1400, 60, "— attribution, role or source", 28, 400, "#9b9ba6", "center", FONT_BODY),
    ]),
  },
  {
    id: "twocol",
    name: "Two columns",
    build: () => page("#ffffff", [
      text(140, 110, 1200, 110, "Side by side", 68, 700, INK),
      shape("rect", 140, 240, 780, 700, "#f6f4ee", 28),
      shape("rect", 1000, 240, 780, 700, INK, 28),
      text(210, 330, 640, 90, "Before", 48, 700, INK),
      text(210, 450, 620, 300, "The current state, explained simply — what it costs, what it misses, why it hurts.",
        30, 400, MUTED, "left", FONT_BODY),
      text(1070, 330, 640, 90, "After", 48, 700, "#f6f4ee"),
      text(1070, 450, 620, 300, "The future state in the same shape — what changes, what it saves, why it wins.",
        30, 400, "#b9b9c4", "left", FONT_BODY),
      shape("rect", 210, 850, 90, 10, ACCENT, 5),
      shape("rect", 1070, 850, 90, 10, ACCENT, 5),
    ]),
  },
  {
    id: "closing",
    name: "Thank you",
    build: () => page(INK, [
      shape("ellipse", -300, -300, 700, 700, "#26262e"),
      shape("rect", W / 2 - 70, 330, 140, 12, ACCENT, 6),
      text(260, 400, 1400, 200, "Thank you", 130, 700, "#f6f4ee", "center"),
      text(260, 640, 1400, 60, "questions@yourteam.com · glybette.com", 30, 400, "#9b9ba6", "center", FONT_BODY),
    ]),
  },
];
