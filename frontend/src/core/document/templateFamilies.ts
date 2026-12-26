/**
 * Template families — 12 visual themes × 13 archetypes = 156 designed slides.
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
  {
    family: "Midnight",
    bg: "#0e1526", paper: "#1b2540", ink: "#eef1f8", muted: "#8b96b3",
    accent: "#5e8cff", fontDisplay: "Sora", fontBody: "Inter", dark: true,
  },
  {
    family: "Sunset",
    bg: "#2b1611", paper: "#40211a", ink: "#fbeee4", muted: "#c39a89",
    accent: "#ff8a4c", fontDisplay: "DM Serif Display", fontBody: "Inter", dark: true,
  },
  {
    family: "Forest",
    bg: "#0f1f17", paper: "#1c3327", ink: "#e9f2ea", muted: "#8fae99",
    accent: "#7bc950", fontDisplay: "Space Grotesk", fontBody: "Inter", dark: true,
  },
  {
    family: "Blush",
    bg: "#fdf2f4", paper: "#f7dfe5", ink: "#3d1f2a", muted: "#a37786",
    accent: "#d4447c", fontDisplay: "Playfair Display", fontBody: "Inter", dark: false,
  },
  {
    family: "Ocean",
    bg: "#eef6f7", paper: "#d4e9ec", ink: "#10333c", muted: "#5f8590",
    accent: "#0e8a9e", fontDisplay: "Archivo", fontBody: "Inter", dark: false,
  },
  {
    family: "Swiss",
    bg: "#f5f5f4", paper: "#e4e4e2", ink: "#161616", muted: "#757574",
    accent: "#e02417", fontDisplay: "Archivo", fontBody: "Inter", dark: false,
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
  {
    kind: "agenda",
    name: "Agenda",
    build: (t) => page(t, [
      text(t, 140, 120, 800, 110, "Today", 76, 700),
      shape("rect", 140, 244, 90, 10, t.accent, 5),
      ...[0, 1, 2, 3].flatMap((i) => [
        text(t, 140, 330 + i * 172, 120, 90, `0${i + 1}`, 54, 700, t.accent),
        text(t, 300, 330 + i * 172, 1150, 66,
          ["The opening — why we are here", "The evidence, in three chapters",
           "What it means for the roadmap", "Questions and the close"][i]!, 44, 600),
        shape("rect", 300, 430 + i * 172, 1460, 2, t.paper),
      ]),
    ]),
  },
  {
    kind: "compare",
    name: "Comparison",
    build: (t) => page(t, [
      text(t, 140, 110, 1200, 100, "Two ways forward", 68, 700),
      shape("rect", 140, 240, 700, 700, t.paper, 24),
      shape("rect", 1080, 240, 700, 700, t.accent, 24),
      text(t, 210, 310, 560, 70, "Option A", 44, 700),
      text(t, 210, 420, 540, 420,
        "The safe path.\n\nLower cost, familiar ground, slower payoff. Use this column to argue the honest case.",
        30, 400, t.muted, "left", false),
      text(t, 1150, 310, 560, 70, "Option B", 44, 700, t.dark ? t.bg : "#ffffff"),
      text(t, 1150, 420, 540, 420,
        "The bold path.\n\nHigher stakes, new ground, the bigger story. Use this column to make it concrete.",
        30, 400, t.dark ? t.bg : "#ffffff", "left", false),
    ]),
  },
  {
    kind: "team",
    name: "Team",
    build: (t) => page(t, [
      text(t, 140, 110, 1100, 100, "The people behind it", 68, 700),
      shape("rect", 140, 240, 90, 10, t.accent, 5),
      ...[0, 1, 2].flatMap((i) => [
        shape("ellipse", 170 + i * 560, 350, 300, 300, t.paper),
        text(t, 170 + i * 560, 420, 300, 130, ["AK", "JM", "SR"][i]!, 74, 700, t.accent, "center"),
        text(t, 130 + i * 560, 720, 380, 60, ["Alex Kim", "Jo Mora", "Sam Ray"][i]!, 36, 650, t.ink, "center"),
        text(t, 130 + i * 560, 788, 380, 50, ["Design", "Engineering", "Story"][i]!, 26, 400, t.muted, "center", false),
      ]),
    ]),
  },
  {
    kind: "timeline",
    name: "Timeline",
    build: (t) => page(t, [
      text(t, 140, 120, 1100, 100, "The road so far", 68, 700),
      shape("rect", 160, 560, 1600, 4, t.paper),
      ...[0, 1, 2, 3].flatMap((i) => [
        shape("ellipse", 220 + i * 440, 546, 32, 32, t.accent),
        text(t, 165 + i * 440, 450, 200, 60, ["Q1", "Q2", "Q3", "Q4"][i]!, 40, 700, t.accent),
        text(t, 130 + i * 440, 630, 300, 120,
          ["The first sketch", "Proof it works", "The hard pivot", "Where we are now"][i]!, 30, 600),
      ]),
    ]),
  },
  {
    kind: "stats",
    name: "Stats row",
    build: (t) => page(t, [
      text(t, 140, 110, 1200, 100, "The numbers that matter", 64, 700),
      ...[0, 1, 2].flatMap((i) => [
        shape("rect", 140 + i * 580, 300, 500, 560, t.paper, 24),
        text(t, 190 + i * 580, 400, 400, 170, ["3.2×", "92%", "14d"][i]!, 120, 700, t.accent),
        shape("rect", 196 + i * 580, 610, 70, 8, t.accent, 4),
        text(t, 196 + i * 580, 660, 390, 110,
          ["Growth since the pivot", "Users who come back weekly", "Idea to first launch"][i]!, 32, 600),
      ]),
    ]),
  },
  {
    kind: "process",
    name: "Process",
    build: (t) => page(t, [
      text(t, 140, 110, 1100, 100, "How it works", 68, 700),
      shape("rect", 140, 240, 90, 10, t.accent, 5),
      ...[0, 1, 2].flatMap((i) => [
        shape("ellipse", 200 + i * 580, 380, 110, 110, t.accent),
        text(t, 200 + i * 580, 398, 110, 80, `${i + 1}`, 52, 700, t.dark ? t.bg : "#ffffff", "center"),
        ...(i < 2 ? [shape("rect", 330 + i * 580, 432, 420, 4, t.paper)] : []),
        text(t, 150 + i * 580, 550, 420, 70, ["Discover", "Design", "Deliver"][i]!, 44, 700),
        text(t, 150 + i * 580, 636, 410, 150,
          ["Frame the problem before touching the solution.",
           "Shape the answer, test it against reality.",
           "Ship it, measure it, tell the story."][i]!, 27, 400, t.muted, "left", false),
      ]),
    ]),
  },
  {
    kind: "closing",
    name: "Closing",
    build: (t) => page(t, [
      shape("ellipse", W - 380, H - 380, 560, 560, t.paper),
      text(t, 260, 360, 1400, 200, "Thank you", 130, 700, t.ink, "center"),
      shape("rect", W / 2 - 70, 620, 140, 10, t.accent, 5),
      text(t, 260, 690, 1400, 70, "Questions welcome — find us after the talk", 32, 400, t.muted, "center", false),
      text(t, 260, 880, 1400, 60, "hello@yourteam.com", 30, 600, t.accent, "center", false),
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
