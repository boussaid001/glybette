/**
 * Template families — 100+ curated themes, each a 10-16 page deck.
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

const BASE_THEMES: readonly TemplateTheme[] = [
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


type ThemeTuple = [string, string, string, string, string, string, string, string, boolean];

const EXTRA_THEMES: readonly ThemeTuple[] = [
  // ---- dark luxury & premium ----
  ["Gilded", "#141210", "#241f1a", "#f3ead9", "#a3937c", "#c9a227", "Playfair Display", "Inter", true],
  ["Noir", "#0c0c0e", "#1b1b20", "#f2f2f0", "#8d8d95", "#e8e4d8", "Cormorant Garamond", "Inter", true],
  ["Emerald luxe", "#0d1a12", "#1a2e21", "#eef5ec", "#8aa892", "#d4af37", "Fraunces", "Inter", true],
  ["Sapphire", "#0a1220", "#16233c", "#e8eefb", "#7f93b8", "#c9a227", "Cormorant Garamond", "Inter", true],
  ["Velvet", "#1c0f1e", "#2e1a31", "#f6ecf7", "#ab8eb0", "#e0aaff", "Fraunces", "Inter", true],
  ["Onyx gold", "#101010", "#1e1e1e", "#f5f2ea", "#9a958a", "#bf9b30", "Instrument Serif", "Inter", true],
  ["Bordeaux", "#1e0e14", "#331823", "#f9edf1", "#b08a99", "#e75480", "Playfair Display", "Inter", true],
  ["Royal ink", "#101426", "#1c2240", "#eceffd", "#8b95c2", "#f0c75e", "Cormorant Garamond", "Inter", true],
  ["Copper smoke", "#181410", "#28221b", "#f4ede2", "#a89a85", "#cd7f52", "Fraunces", "Inter", true],
  ["Midnight rose", "#1a1016", "#2c1c26", "#f8ecf2", "#a88a9c", "#ff6b9d", "Instrument Serif", "Inter", true],

  // ---- tech & startup ----
  ["Rocket", "#0d1117", "#1c2330", "#f0f4fa", "#8494ab", "#58e000", "Space Grotesk", "Inter", true],
  ["Circuit", "#0a0f1e", "#141c33", "#e6ecfa", "#7d8db3", "#00e5ff", "Syne", "Inter", true],
  ["Neon night", "#0e0a1f", "#1c1538", "#efeaff", "#9485c7", "#c0f", "Syne", "Inter", true],
  ["Quantum", "#0f1419", "#1b2530", "#eaf2f8", "#7e96a8", "#4cc9f0", "Space Grotesk", "Inter", true],
  ["Orbit", "#100d1c", "#201a36", "#f0edfc", "#8f86b8", "#7b5cff", "Outfit", "Inter", true],
  ["Terminal", "#0c120c", "#18241b", "#e8f5e9", "#7fa387", "#39ff88", "Space Grotesk", "Inter", true],
  ["Hyperdrive", "#120b1e", "#211439", "#f1eafe", "#9684c4", "#ff2ea6", "Syne", "Inter", true],
  ["Deep space", "#070b14", "#131c2e", "#e8eef9", "#7188ab", "#5e8cff", "Outfit", "Inter", true],
  ["Cyberlime", "#0f1408", "#1e2712", "#f2f9e6", "#97ab7f", "#c8f542", "Space Grotesk", "Inter", true],
  ["Infra", "#121417", "#20242b", "#f0f3f7", "#8b94a1", "#ff5c38", "Archivo", "Inter", true],

  // ---- editorial & print ----
  ["Broadsheet", "#fbf9f4", "#efe9dc", "#1a1a18", "#82806f", "#b3282d", "Cormorant Garamond", "Inter", false],
  ["Journal", "#f8f6f0", "#eae4d5", "#22201c", "#8a8574", "#1c4e80", "Libre Baskerville", "Inter", false],
  ["Monogram", "#faf7f2", "#efe8db", "#2a2118", "#96897a", "#7c4a21", "Playfair Display", "Inter", false],
  ["Edition", "#f4f1ea", "#e6dfd0", "#17150f", "#7d7867", "#c4402f", "Fraunces", "Inter", false],
  ["Feuille", "#f9f7f1", "#ece6d6", "#1f1d18", "#8b8674", "#3a5f3a", "Instrument Serif", "Inter", false],
  ["Column", "#f6f4ef", "#e9e4d8", "#1c1a17", "#847f70", "#10286b", "Libre Baskerville", "Inter", false],
  ["Paper ink", "#fdfcf8", "#f0ede2", "#141311", "#87837a", "#1a1a1a", "Cormorant Garamond", "Inter", false],
  ["Gazette", "#f5f2ea", "#e8e2d2", "#201c15", "#8c8471", "#8c2f39", "Playfair Display", "Inter", false],
  ["Manuscript", "#faf6ec", "#f0e9d6", "#25211a", "#948a76", "#a0722c", "Instrument Serif", "Inter", false],
  ["Typewriter", "#f7f4ed", "#eae5d7", "#1e1c18", "#88837a", "#333333", "Zilla Slab", "Inter", false],

  // ---- minimal & architectural ----
  ["Gallery", "#ffffff", "#f0efec", "#101010", "#8f8f8c", "#101010", "Archivo", "Inter", false],
  ["Studio", "#f2f2f0", "#e2e2de", "#141414", "#85857f", "#ff4d00", "Archivo", "Inter", false],
  ["Bauhaus", "#f4f2ec", "#e6e2d6", "#181818", "#84806f", "#e02417", "Archivo", "Inter", false],
  ["Nordic", "#f7f7f5", "#e8e8e4", "#1d1d1b", "#8d8d88", "#4a6fa5", "Outfit", "Inter", false],
  ["Brutalist", "#ececea", "#d8d8d4", "#0e0e0e", "#767672", "#0e0e0e", "Archivo", "Inter", false],
  ["Zen", "#f6f5f2", "#e9e7e0", "#21201d", "#8f8c83", "#97a28a", "Outfit", "Inter", false],
  ["Atelier", "#f3f1ec", "#e5e1d7", "#191713", "#857f72", "#c1a875", "Cormorant Garamond", "Inter", false],
  ["Grid", "#fbfbfb", "#eeedeb", "#131313", "#8a8a86", "#2255ff", "Space Grotesk", "Inter", false],
  ["Concrete", "#e8e7e5", "#d6d5d1", "#1c1c1a", "#7f7e7a", "#e8600c", "Archivo", "Inter", false],
  ["Folio", "#f9f8f6", "#edebe6", "#1b1a17", "#8a877f", "#2e4a3d", "Instrument Serif", "Inter", false],

  // ---- warm & organic ----
  ["Terracotta", "#f7ece2", "#eeddc9", "#3a2418", "#a08468", "#c4572e", "Fraunces", "Inter", false],
  ["Honey", "#fbf3e1", "#f3e4c3", "#3d2c12", "#a08d63", "#d9861c", "Instrument Serif", "Inter", false],
  ["Olive grove", "#f2f3e8", "#e0e5c9", "#2a3118", "#8b916a", "#6b8e23", "Instrument Serif", "Inter", false],
  ["Desert", "#f6ead9", "#ecdabd", "#3b2a1a", "#a89075", "#d4692a", "Fraunces", "Inter", false],
  ["Harvest", "#f8f0e0", "#eedfc2", "#33250f", "#9c8a64", "#b8641b", "Playfair Display", "Inter", false],
  ["Clay", "#f5e9e2", "#ead5c8", "#38241c", "#a08473", "#b85438", "Instrument Serif", "Inter", false],
  ["Wheat", "#faf4e4", "#f0e4c8", "#322913", "#9c8f6c", "#c2983a", "Cormorant Garamond", "Inter", false],
  ["Cinnamon", "#f6e8de", "#ecd2bf", "#3c241a", "#a5846f", "#a34a24", "Fraunces", "Inter", false],
  ["Sahara", "#f3e7d3", "#e8d5b5", "#332514", "#9d8a68", "#c17e2c", "Instrument Serif", "Inter", false],
  ["Amber glow", "#2a1a08", "#402c12", "#faeedd", "#c09a68", "#ffb347", "Playfair Display", "Inter", true],

  // ---- ocean & sky ----
  ["Deep sea", "#0a1c26", "#12303e", "#e8f3f6", "#7ba2b0", "#2ec4b6", "Sora", "Inter", true],
  ["Glacier", "#eef5f8", "#d8e9f0", "#10303f", "#6a8fa0", "#1e88a8", "Sora", "Inter", false],
  ["Marina", "#f0f7f9", "#dceaef", "#0f2f3d", "#6f93a1", "#0e7c9e", "Archivo", "Inter", false],
  ["Storm", "#18222e", "#263444", "#e8eef4", "#8499ac", "#5ea8e8", "Sora", "Inter", true],
  ["Lagoon", "#eaf7f4", "#d2ece4", "#0e332e", "#62918a", "#0ba88f", "Outfit", "Inter", false],
  ["Navy seal", "#0c1622", "#182637", "#e9eff6", "#7e93aa", "#e8b936", "Archivo", "Inter", true],
  ["Arctic", "#f2f7f9", "#e0edf2", "#122c3a", "#7492a2", "#3385c0", "Outfit", "Inter", false],
  ["Coral reef", "#fef4ee", "#fbe3d4", "#3c2015", "#a88571", "#ff6f4c", "Sora", "Inter", false],
  ["Harbor", "#10202e", "#1d3345", "#e9f1f6", "#7e9aac", "#f4a940", "Sora", "Inter", true],
  ["Mist", "#f0f4f5", "#dfe8ea", "#1d2f35", "#7b9096", "#5b8c8a", "Outfit", "Inter", false],

  // ---- vibrant & bold ----
  ["Electric", "#1a0f2e", "#2c1a4a", "#f2eaff", "#9b85c9", "#ffe600", "Syne", "Inter", true],
  ["Tropic", "#fffbee", "#fdeed3", "#232010", "#9a916e", "#ff4f9a", "Poppins", "Inter", false],
  ["Flare", "#1c0e0e", "#321a18", "#fcede8", "#b08681", "#ff3d2e", "Archivo", "Inter", true],
  ["Candy", "#fff0f6", "#fbdbe9", "#3d1a2c", "#a97e92", "#f43f8e", "Poppins", "Inter", false],
  ["Laser", "#0d0d16", "#1b1b2c", "#ececfd", "#8585ab", "#00ffd0", "Syne", "Inter", true],
  ["Punch", "#211340", "#352460", "#f0eaff", "#9c8cc9", "#ffd735", "Syne", "Inter", true],
  ["Zest", "#fffaeb", "#fdf0c8", "#33300f", "#a29a68", "#ff9f1c", "Poppins", "Inter", false],
  ["Vivid", "#150828", "#261243", "#efe6ff", "#9278bd", "#00e5a0", "Outfit", "Inter", true],
  ["Magenta pop", "#240b1e", "#3d1733", "#fcecf6", "#b384a5", "#ffcf3f", "Poppins", "Inter", true],
  ["Acid", "#101c08", "#1f3312", "#f0f9e4", "#8fa873", "#d4ff3f", "Archivo", "Inter", true],

  // ---- soft & calm ----
  ["Lavender mist", "#f5f2fa", "#e7e0f2", "#2c2440", "#8d84a8", "#7c68c4", "Outfit", "Inter", false],
  ["Powder", "#f2f6fb", "#e2ecf6", "#1d2c40", "#7d92ac", "#4a7ec2", "Outfit", "Inter", false],
  ["Sage", "#f1f5f0", "#dfe9dd", "#23311f", "#7e9077", "#5c8a4f", "Instrument Serif", "Inter", false],
  ["Rosewater", "#faf1f1", "#f3e0e0", "#3a2222", "#a88888", "#c96a6a", "Cormorant Garamond", "Inter", false],
  ["Cloud", "#f6f8fa", "#e8edf1", "#1e2a33", "#8195a1", "#5a8db8", "Outfit", "Inter", false],
  ["Mint cream", "#f0faf5", "#dcf2e6", "#143326", "#6f9a85", "#1fa87a", "Sora", "Inter", false],
  ["Peach sorbet", "#fff5ee", "#fbe6d5", "#3d2716", "#ab9077", "#f08c4a", "Poppins", "Inter", false],
  ["Lilac", "#f6f2fa", "#e9dff2", "#2f2340", "#9184a8", "#9b6fd0", "Instrument Serif", "Inter", false],
  ["Butter", "#fdfaf0", "#f6efda", "#332f18", "#9c9470", "#d4b640", "Instrument Serif", "Inter", false],
  ["Serene", "#f3f6f4", "#e2eae4", "#1f2e28", "#7d948a", "#4d8878", "Cormorant Garamond", "Inter", false],

  // ---- industry & occasion ----
  ["Boardroom", "#101318", "#1c2129", "#edf1f6", "#8a94a3", "#c9a227", "Archivo", "Inter", true],
  ["Clinic", "#f2f9f9", "#dff0f0", "#10333a", "#6f949a", "#0e9eaa", "Sora", "Inter", false],
  ["Academia", "#f7f4ec", "#eae3d0", "#25211a", "#8d8672", "#7a1f2b", "Libre Baskerville", "Inter", false],
  ["Atrium", "#0f1c14", "#1b3023", "#ecf5ee", "#82a58d", "#e0b53e", "Cormorant Garamond", "Inter", true],
  ["Runway", "#0e0e10", "#1c1c20", "#f5f4f2", "#8e8e94", "#f5f4f2", "Syne", "Inter", true],
  ["Vineyard", "#1c1016", "#301c26", "#f5ebee", "#a88795", "#8e3b5c", "Playfair Display", "Inter", true],
  ["Bakery", "#fbf2e6", "#f3e2cc", "#382715", "#a08c6e", "#c77b3a", "Instrument Serif", "Inter", false],
  ["Alpine", "#eef4f6", "#d9e8ec", "#122e38", "#6f8f9c", "#2a7a9e", "Archivo", "Inter", false],
  ["Foundry", "#171512", "#262219", "#f2eee2", "#9c9382", "#e87f2e", "Archivo", "Inter", true],
  ["Botanical", "#101a0f", "#1e2f1c", "#eef6ea", "#87a883", "#b8d94a", "Fraunces", "Inter", true],
  ["Cascade", "#f0f5fb", "#dde9f5", "#152a3d", "#728fa5", "#2f6fc2", "Poppins", "Inter", false],
  ["Ember", "#1e1008", "#331d0e", "#faeee0", "#bb9268", "#ff7a29", "Archivo", "Inter", true],
];

const EXTRA_EXPANDED: readonly TemplateTheme[] = EXTRA_THEMES.map(
  ([family, bg, paper, ink, muted, accent, fontDisplay, fontBody, dark]) => ({
    family, bg, paper, ink, muted, accent, fontDisplay, fontBody, dark,
  }),
);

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
  {
    kind: "pricing",
    name: "Pricing",
    build: (t) => page(t, [
      text(t, 140, 100, 1300, 100, "Simple, honest pricing", 66, 700),
      ...[0, 1, 2].flatMap((i) => [
        shape("rect", 140 + i * 580, 280, 500, 640, i === 1 ? t.accent : t.paper, 24),
        text(t, 200 + i * 580, 340, 380, 60, ["Starter", "Studio", "Scale"][i]!, 36, 700,
          i === 1 ? (t.dark ? t.bg : "#ffffff") : undefined),
        text(t, 200 + i * 580, 430, 380, 110, ["$9", "$29", "$79"][i]!, 92, 700,
          i === 1 ? (t.dark ? t.bg : "#ffffff") : t.accent),
        text(t, 200 + i * 580, 590, 380, 240,
          ["The essentials to begin\n\n\u2022 Core features\n\u2022 Single workspace",
           "Everything in Starter, plus\n\n\u2022 Unlimited projects\n\u2022 Priority support",
           "For teams that mean it\n\n\u2022 Everything in Studio\n\u2022 Dedicated success"][i]!,
          26, 400, i === 1 ? (t.dark ? t.bg : "#ffffff") : t.muted, "left", false),
      ]),
    ]),
  },
  {
    kind: "checklist",
    name: "Checklist",
    build: (t) => page(t, [
      text(t, 140, 110, 1100, 100, "Before we ship", 68, 700),
      shape("rect", 140, 240, 90, 10, t.accent, 5),
      ...[0, 1, 2, 3].flatMap((i) => [
        shape("rect", 150, 330 + i * 160, 44, 44, i < 2 ? t.accent : "transparent", 10),
        text(t, 150, 332 + i * 160, 44, 44, i < 2 ? "\u2713" : "", 30, 700, t.dark ? t.bg : "#ffffff", "center"),
        shape("rect", 148, 328 + i * 160, 44, 44, "transparent", 10),
        text(t, 240, 322 + i * 160, 1100, 70,
          ["The story reads in thirty seconds", "Every number has a source",
           "Rehearsed out loud, twice", "The backup plan is ready"][i]!, 40, 600),
      ]),
    ]),
  },
  {
    kind: "statement",
    name: "Statement",
    build: (t) => page(t, [
      shape("rect", 160, 240, 90, 10, t.accent, 5),
      text(t, 160, 330, 1600, 340, "We believe the best ideas\ndeserve to be understood.", 96, 700),
      text(t, 160, 760, 1200, 60, "Everything we build follows from that one sentence.", 30, 400, t.muted, "left", false),
    ]),
  },
];

export const THEMES: readonly TemplateTheme[] = [...BASE_THEMES, ...EXTRA_EXPANDED];

/**
 * The expanded template library — curated per deck, not a mechanical
 * matrix. Every deck always opens with its title slide and closes with
 * the thank-you page; between those anchors it carries 8-14 archetypes
 * rotated by the theme's position, so decks land at 10-16 pages and two
 * families never feel like the same deck in different colors.
 */
const curated = (themeIndex: number): readonly Archetype[] => {
  const count = 8 + (themeIndex % 7); // 8-14 middle pages -> 10-16 total
  const middle = ARCHETYPES.filter((a) => a.kind !== "title" && a.kind !== "closing");
  const rotated = middle.map((_, i) => middle[(i + themeIndex * 5) % middle.length]!);
  const title = ARCHETYPES.find((a) => a.kind === "title")!;
  const closing = ARCHETYPES.find((a) => a.kind === "closing")!;
  return [title, ...rotated.slice(0, count), closing];
};

export const FAMILY_LAYOUTS: readonly Layout[] = THEMES.flatMap((theme, themeIndex) =>
  curated(themeIndex).map((archetype) => ({
    id: `${theme.family.toLowerCase().replace(/\s+/g, "-")}-${archetype.kind}`,
    name: archetype.name,
    family: theme.family,
    build: () => archetype.build(theme),
  })),
);
