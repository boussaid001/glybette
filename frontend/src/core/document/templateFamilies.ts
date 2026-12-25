/**
 * Template families — 4 visual themes × 6 archetypes = 24 designed slides.
 * Generating from themes keeps every family internally consistent (colors,
 * fonts, rhythm) and avoids 24 copies of the same layout code.
 */
import type { ShapeElement, SlidePage, TextElement } from "./types";
import { newId } from "./types";
import type { Layout } from "./layouts";

const W = 1920;
const H = 1080;

export type TemplateTheme = {
  readonly family: string;
  readonly bg: string;
  readonly paper: string;
  readonly ink: string;
  readonly muted: string;
  readonly accent: string;
  readonly fontDisplay: string;
  readonly fontBody: string;
  readonly dark: boolean;
};

export const THEMES: readonly TemplateTheme[] = [
  {
    family: "Corporate dark",
    bg: "#17171c", paper: "#26262e", ink: "#f6f4ee", muted: "#9b9ba6",
    accent: "#a3c400", fontDisplay: "Space Grotesk", fontBody: "Inter", dark: true,
  },
  {
    family: "Editorial light",
    bg: "#faf8f3", paper: "#ece7db", ink: "#1c1a16", muted: "#7a7468",
    accent: "#c4402f", fontDisplay: "Playfair Display", fontBody: "Inter", dark: false,
  },
  {
    family: "Bold color",
    bg: "#4334c8", paper: "#5546e0", ink: "#ffffff", muted: "#c5c0f5",
    accent: "#ffd735", fontDisplay: "Space Grotesk", fontBody: "Inter", dark: true,
  },
  {
    family: "Minimal",
    bg: "#ffffff", paper: "#f2f2f0", ink: "#111111", muted: "#8a8a8a",
    accent: "#111111", fontDisplay: "Inter", fontBody: "Inter", dark: false,
  },
  {
    family: "Nature",
    bg: "#f4f1e8", paper: "#dfe7d3", ink: "#1e3226", muted: "#6f7f6a",
    accent: "#3e7c4f", fontDisplay: "Playfair Display", fontBody: "Inter", dark: false,
  },
  {
    family: "Playful",
    bg: "#fff4e4", paper: "#ffe1a8", ink: "#22203a", muted: "#8a7d9b",
    accent: "#ff5c8a", fontDisplay: "Lobster", fontBody: "Inter", dark: false,
  },
];

function text(
  theme: TemplateTheme,
  x: number, y: number, width: number, height: number,
  content: string, fontSize: number, fontWeight: number,
  color?: string, align: "left" | "center" | "right" = "left", display = true,
): TextElement {
  return {
    id: newId(), type: "text", x, y, width, height, rotation: 0, opacity: 1,
    content, fontFamily: display ? theme.fontDisplay : theme.fontBody,
    fontSize, fontWeight, color: color ?? theme.ink, align, lineHeight: 1.15,
  };
}

function shape(
  shapeKind: ShapeElement["shapeKind"],
  x: number, y: number, width: number, height: number,
  fill: string, cornerRadius = 0,
): ShapeElement {
  return {
    id: newId(), type: "shape", shapeKind, x, y, width, height,
    rotation: 0, opacity: 1, fill, stroke: "transparent", strokeWidth: 0, cornerRadius,
  };
}

function page(theme: TemplateTheme, elements: SlidePage["elements"]): SlidePage {
  return { id: newId(), background: theme.bg, elements };
}

type Archetype = {
  readonly kind: string;
  readonly name: string;
  readonly build: (theme: TemplateTheme) => SlidePage;
};

const ARCHETYPES: readonly Archetype[] = [
  {
    kind: "title",
    name: "Title slide",
    build: (t) => page(t, [
      shape("rect", 0, H - 200, W, 200, t.dark ? t.paper : t.ink),
      shape("rect", 160, 218, 96, 14, t.accent, 7),
      text(t, 160, 330, 1300, 300, "Your big idea,\nbeautifully told", 112, 700),
      text(t, 160, 670, 900, 60, "A subtitle that frames the story in one line", 33, 400, t.muted, "left", false),
      text(t, 160, H - 152, 800, 44, "Presented by Your Name", 26, 500, t.dark ? t.ink : t.bg, "left", false),
      text(t, W - 460, H - 152, 300, 44, "2026", 26, 600, t.dark ? t.ink : t.bg, "right", false),
    ]),
  },
  {
    kind: "section",
    name: "Section header",
    build: (t) => page(t, [
      shape("ellipse", W - 420, -260, 640, 640, t.paper),
      text(t, 160, 380, 260, 110, "01", 96, 700, t.accent),
      text(t, 160, 510, 1300, 160, "The section title", 92, 700),
      shape("rect", 160, 706, 140, 10, t.accent, 5),
    ]),
  },
  {
    kind: "bullets",
    name: "Key points",
    build: (t) => page(t, [
      text(t, 140, 120, 1200, 120, "What matters today", 72, 700),
      shape("rect", 140, 252, 80, 10, t.accent, 5),
      ...[0, 1, 2].flatMap((i) => [
        shape("ellipse", 148, 358 + i * 190, 26, 26, t.accent),
        text(t, 220, 342 + i * 190, 1300, 80,
          ["First point, stated as a clear headline",
           "Second point with the evidence behind it",
           "Third point that lands the conclusion"][i]!, 42, 600),
        text(t, 220, 417 + i * 190, 1250, 60,
          "One supporting line in a quieter voice, keeping the slide breathable.", 27, 400, t.muted, "left", false),
      ]),
    ]),
  },
  {
    kind: "split",
    name: "Image + text",
    build: (t) => page(t, [
      shape("rect", 0, 0, W / 2, H, t.paper),
      shape("rect", W / 2 + 130, 300, 120, 12, t.accent, 6),
      text(t, W / 2 + 130, 362, 720, 190, "Half the slide\nfor the story", 76, 700),
      text(t, W / 2 + 130, 630, 660, 210,
        "Use the right column for the narrative and let the left carry a strong visual. Balance is what makes this layout feel calm.",
        30, 400, t.muted, "left", false),
    ]),
  },
  {
    kind: "bignumber",
    name: "Big number",
    build: (t) => page(t, [
      shape("ellipse", -240, H - 420, 520, 520, t.paper),
      text(t, 140, 200, 1500, 320, "87%", 260, 700),
      shape("rect", 150, 566, 110, 12, t.accent, 6),
      text(t, 150, 626, 1200, 90, "The metric that proves the point", 48, 600),
      text(t, 150, 726, 1050, 70, "Context in a single sentence — where the number comes from and why it matters.",
        28, 400, t.muted, "left", false),
    ]),
  },
  {
    kind: "quote",
    name: "Quote",
    build: (t) => page(t, [
      text(t, 220, 240, 1480, 400, "“The best way to predict the future is to invent it.”", 84, 600, t.ink, "center"),
      shape("rect", W / 2 - 60, 700, 120, 10, t.accent, 5),
      text(t, 220, 750, 1480, 60, "Alan Kay", 32, 500, t.muted, "center", false),
    ]),
  },
];

/** The expanded template library — every family × archetype combination. */
export const FAMILY_LAYOUTS: readonly Layout[] = ARCHETYPES.flatMap((archetype) =>
  THEMES.map((theme) => ({
    id: `${theme.family.toLowerCase().replace(/\s+/g, "-")}-${archetype.kind}`,
    name: archetype.name,
    family: theme.family,
    build: () => archetype.build(theme),
  })),
);
