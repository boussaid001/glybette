import { useEffect, useRef, useState } from "react";
import { addElement, addPage, newId } from "@core/document";
import type { Element, ShapeKind, TextElement } from "@core/document";
import { useDocumentStore } from "./documentStore";
import { preloadFontPreviews } from "./fontCatalog";
import { UploadsPanel } from "./UploadsPanel";
import { ElementsExtras } from "./ElementsPanelContent";
import { AssetsPanel } from "./AssetsPanel";
import { TemplatesPanel } from "./TemplatesPanel";
import type { UploadsApi } from "./UploadsPanel";
import { BrandPanel } from "./BrandPanel";
import { ProjectsPanel } from "./ProjectsPanel";
import type { ProjectsApi } from "./ProjectsPanel";
import type { ComponentProps } from "react";

type Tab = "templates" | "elements" | "text" | "uploads" | "brand" | "projects";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "templates", label: "Design", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { id: "elements", label: "Elements", icon: "M12 3l3.5 6h-7zM7 15a3.5 3.5 0 1 0 0-.01M14 12h6v6h-6z" },
  { id: "text", label: "Text", icon: "M5 5h14v3H5zM10.5 5h3v14h-3z" },
  { id: "uploads", label: "Uploads", icon: "M12 16V7m0 0-3.5 3.5M12 7l3.5 3.5M5 19h14" },
  { id: "brand", label: "Brand", icon: "M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1-2.5S12 16 13.5 16H17a4 4 0 0 0 4-4c0-5-4-9-9-9Z" },
  { id: "projects", label: "Projects", icon: "M3 5a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" },
];

const SHAPE_PRESETS: { kind: ShapeKind; label: string; fill: string; cornerRadius?: number }[] = [
  { kind: "rect", label: "Square", fill: "#a3c400" },
  { kind: "rect", label: "Rounded", fill: "#8b5cf6", cornerRadius: 24 },
  { kind: "ellipse", label: "Circle", fill: "#6ec5ff" },
  { kind: "triangle", label: "Triangle", fill: "#ffb36b" },
  { kind: "line", label: "Line", fill: "#17171c" },
  { kind: "rect", label: "Soft", fill: "#f6c6d9", cornerRadius: 12 },
  { kind: "ellipse", label: "Dot", fill: "#ff6b57" },
  { kind: "rect", label: "Ink block", fill: "#17171c" },
];

/**
 * Text insertion architecture — every preset is a partial text element the
 * inserter centers on the slide. Combos are multi-element compositions
 * (button+label, layered echo, hero stacks) inserted under one groupId so
 * they move as a unit, exactly like Canva's font combinations.
 */
type TextSpec = {
  readonly content: string;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly fontWeight: number;
  readonly color?: string;
  readonly align?: "left" | "center" | "right";
  readonly lineHeight?: number;
  readonly width?: number;
  readonly height?: number;
  readonly italic?: boolean;
  readonly underline?: boolean;
  readonly strikethrough?: boolean;
  readonly uppercase?: boolean;
  readonly letterSpacing?: number;
  readonly effect?: TextElement["effect"];
  readonly animation?: TextElement["animation"];
  readonly opacity?: number;
  readonly rotation?: number;
};

function textElement(spec: TextSpec, cx: number, cy: number, docW: number): TextElement {
  const width = spec.width ?? 1100;
  const lines = spec.content.split("\n").length;
  const height = spec.height ?? Math.ceil(spec.fontSize * 1.4 * (spec.lineHeight ?? 1.15) * lines);
  return {
    id: newId(), type: "text",
    x: Math.round((docW - width) / 2 + cx),
    y: Math.round(cy - height / 2),
    width, height,
    rotation: spec.rotation ?? 0,
    opacity: spec.opacity ?? 1,
    content: spec.content,
    fontFamily: spec.fontFamily,
    fontSize: spec.fontSize,
    fontWeight: spec.fontWeight,
    color: spec.color ?? "#17171c",
    align: spec.align ?? "center",
    lineHeight: spec.lineHeight ?? 1.15,
    ...(spec.italic ? { italic: true } : {}),
    ...(spec.underline ? { underline: true } : {}),
    ...(spec.strikethrough ? { strikethrough: true } : {}),
    ...(spec.uppercase ? { uppercase: true } : {}),
    ...(spec.letterSpacing ? { letterSpacing: spec.letterSpacing } : {}),
    ...(spec.effect ? { effect: spec.effect } : {}),
    ...(spec.animation ? { animation: spec.animation } : {}),
  };
}

function insertShape(kind: ShapeKind, fill: string, cornerRadius = 0) {
  const { doc, activePageId, mutate, select } = useDocumentStore.getState();
  const pageId = activePageId ?? doc?.pages[0]?.id;
  if (!doc || !pageId) return;
  const isLine = kind === "line";
  const width = isLine ? 480 : kind === "ellipse" ? 320 : 360;
  const height = isLine ? 6 : kind === "ellipse" ? 320 : 360;
  const el = {
    id: newId(), type: "shape" as const, shapeKind: kind,
    x: (doc.width - width) / 2, y: (doc.height - height) / 2,
    width, height, rotation: 0, opacity: 1,
    fill, stroke: "transparent", strokeWidth: isLine ? 6 : 0, cornerRadius,
  };
  mutate((d) => addElement(d, pageId, el));
  select(el.id);
}


const PREMIUM_SHAPES: {
  kind: ShapeKind; label: string; fill: string;
  width: number; height: number; preview: string; viewBox?: string;
}[] = [
  { kind: "star", label: "Star", fill: "#ffd15c", width: 340, height: 340,
    preview: "M22 6l4.6 9.9 10.4 1.2-7.7 7 2.1 10.3L22 29.4l-9.4 5-2.1-10.3-7.7-7 10.4-1.2z" },
  { kind: "burst", label: "Burst", fill: "#ff5c8a", width: 360, height: 360,
    preview: "M22 4l2.5 5.2 5.4-1.8.8 5.7 5.7.8-1.8 5.4L39 22l-4.4 2.7 1.8 5.4-5.7.8-.8 5.7-5.4-1.8L22 40l-2.5-5.2-5.4 1.8-.8-5.7-5.7-.8 1.8-5.4L5 22l4.4-2.7-1.8-5.4 5.7-.8.8-5.7 5.4 1.8z" },
  { kind: "heart", label: "Heart", fill: "#ff6b7a", width: 320, height: 300,
    preview: "M22 38C8 28 4 19 8.5 12.5 13 6 20 8 22 14c2-6 9-8 13.5-1.5C40 19 36 28 22 38z" },
  { kind: "hexagon", label: "Hexagon", fill: "#7bc950", width: 360, height: 320,
    preview: "M13 6h18l9 16-9 16H13L4 22z" },
  { kind: "diamond", label: "Diamond", fill: "#6ec5ff", width: 320, height: 320,
    preview: "M22 4l18 18-18 18L4 22z" },
  { kind: "pentagon", label: "Pentagon", fill: "#b58cff", width: 340, height: 330,
    preview: "M22 5l17 12.4L32.5 35h-21L5 17.4z" },
  { kind: "speech", label: "Speech", fill: "#6ec5ff", width: 420, height: 320,
    preview: "M7 5h30a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H20l-7 8 1.5-8H7a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z" },
  { kind: "chevron", label: "Chevron", fill: "#a3c400", width: 400, height: 280,
    preview: "M8 6h22l10 16-10 16H8l10-16z" },
  { kind: "arrowblock", label: "Arrow", fill: "#8b5cf6", width: 460, height: 240,
    preview: "M3 15h20V7l15 15-15 15v-8H3z" },
  { kind: "lightning", label: "Bolt", fill: "#ffd735", width: 260, height: 380,
    preview: "M26 3L10 25h9l-4 16 16-22h-9z" },
  { kind: "cross", label: "Plus", fill: "#ff6b57", width: 320, height: 320,
    preview: "M15 4h14v11h11v14H29v11H15V29H4V15h11z" },
  { kind: "ring", label: "Ring", fill: "#5e8cff", width: 320, height: 320,
    preview: "M22 5a17 17 0 1 0 0 34 17 17 0 0 0 0-34zm0 10a7 7 0 1 1 0 14 7 7 0 0 1 0-14z" },
  { kind: "halfcircle", label: "Half pie", fill: "#ffb36b", width: 360, height: 200,
    preview: "M4 37a18 18 0 0 1 36 0z" },
  { kind: "blob", label: "Blob", fill: "#f6c6d9", width: 380, height: 360,
    preview: "M22 4c10-1 18 6 17 15s-6 18-16 17S5 29 6 20 12 5 22 4z" },
  { kind: "parallelogram", label: "Slant", fill: "#0fb5a8", width: 420, height: 280,
    preview: "M12 6h28L30 38H2z" },
];

function insertPremium(preset: (typeof PREMIUM_SHAPES)[number]) {
  const { doc, activePageId, mutate, select } = useDocumentStore.getState();
  const pageId = activePageId ?? doc?.pages[0]?.id;
  if (!doc || !pageId) return;
  const { width, height } = preset;
  const el = {
    id: newId(), type: "shape" as const, shapeKind: preset.kind,
    x: (doc.width - width) / 2, y: (doc.height - height) / 2,
    width, height, rotation: 0, opacity: 1,
    fill: preset.fill, stroke: "transparent", strokeWidth: 0, cornerRadius: 0,
  };
  mutate((d) => addElement(d, pageId, el));
  select(el.id);
}

function insertTextSpec(spec: TextSpec) {
  const { doc, activePageId, mutate, select } = useDocumentStore.getState();
  const pageId = activePageId ?? doc?.pages[0]?.id;
  if (!doc || !pageId) return;
  const el = textElement(spec, 0, doc.height / 2, doc.width);
  mutate((d) => addElement(d, pageId, el));
  select(el.id);
}

/** Multi-element composition — all members share one groupId and land selected together. */
function insertCombo(build: (docW: number, docH: number) => readonly Element[]) {
  const { doc, activePageId, mutate, select } = useDocumentStore.getState();
  const pageId = activePageId ?? doc?.pages[0]?.id;
  if (!doc || !pageId) return;
  const groupId = newId();
  const els = build(doc.width, doc.height).map((el) => ({ ...el, groupId }) as Element);
  mutate((d) => els.reduce((acc, el) => addElement(acc, pageId, el), d));
  select(els.map((el) => el.id));
}


function ElementsPanel() {
  return (
    <div className="ed-panel-list">
      <AssetsPanel />
      <div className="ed-panel-section">Shapes</div>
      <div className="ed-shapes-grid">
        {SHAPE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="ed-shape-btn"
            onClick={() => insertShape(preset.kind, preset.fill, preset.cornerRadius ?? 0)}
            title={preset.label}
          >
            <svg viewBox="0 0 44 44" width="34" height="34" aria-hidden="true">
              {preset.kind === "rect" && (
                <rect x="6" y="6" width="32" height="32" rx={preset.cornerRadius ? 9 : 1.5} fill={preset.fill} />
              )}
              {preset.kind === "ellipse" && <circle cx="22" cy="22" r="16" fill={preset.fill} />}
              {preset.kind === "triangle" && <path d="M22 7 38 36H6Z" fill={preset.fill} />}
              {preset.kind === "line" && <path d="M6 22h32" stroke={preset.fill} strokeWidth="5" strokeLinecap="round" />}
            </svg>
            <span>{preset.label}</span>
          </button>
        ))}
      </div>
      <div className="ed-panel-section">Premium shapes</div>
      <div className="ed-shapes-grid">
        {PREMIUM_SHAPES.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="ed-shape-btn"
            onClick={() => insertPremium(preset)}
            title={preset.label}
            data-testid={`shape-${preset.kind}`}
          >
            <svg viewBox="0 0 44 44" width="34" height="34" aria-hidden="true">
              <path d={preset.preview} fill={preset.fill} />
            </svg>
            <span>{preset.label}</span>
          </button>
        ))}
      </div>
      <ElementsExtras />
    </div>
  );
}

/* ---- text preset catalog ----
   every entry double-click editable on canvas; the floating toolbar retunes
   font, effect, spacing and animation after insertion. */

const BASIC_TEXTS: { label: string; spec: TextSpec; previewFont?: number }[] = [
  { label: "Add a heading", spec: { content: "Add a heading", fontFamily: "Space Grotesk", fontSize: 96, fontWeight: 700 } },
  { label: "Add a subheading", spec: { content: "Add a subheading", fontFamily: "Space Grotesk", fontSize: 48, fontWeight: 600 } },
  { label: "Add body text", spec: { content: "Add body text — click and type to replace this placeholder.", fontFamily: "Inter", fontSize: 30, fontWeight: 400 } },
  { label: "Add a caption", spec: { content: "A small caption for context", fontFamily: "Inter", fontSize: 22, fontWeight: 400, color: "#6b6b76" } },
  { label: "Add an eyebrow label", spec: { content: "New collection", fontFamily: "Space Grotesk", fontSize: 24, fontWeight: 700, uppercase: true, letterSpacing: 6, color: "#8b5cf6" } },
  { label: "Add a quote line", spec: { content: "Simplicity is the ultimate sophistication.", fontFamily: "Lora", fontSize: 44, fontWeight: 400, italic: true } },
];

const FONT_STYLES: { label: string; spec: TextSpec }[] = [
  { label: "Hero display", spec: { content: "Make it big", fontFamily: "Bebas Neue", fontSize: 170, fontWeight: 400, uppercase: true, letterSpacing: 2 } },
  { label: "Poster bold", spec: { content: "Bold statement", fontFamily: "Anton", fontSize: 130, fontWeight: 400, uppercase: true } },
  { label: "Slab impact", spec: { content: "Heavy hitter", fontFamily: "Alfa Slab One", fontSize: 110, fontWeight: 400 } },
  { label: "Editorial", spec: { content: "The editorial voice", fontFamily: "Abril Fatface", fontSize: 100, fontWeight: 400 } },
  { label: "Elegant serif", spec: { content: "Timeless elegance", fontFamily: "Playfair Display", fontSize: 96, fontWeight: 500, italic: true } },
  { label: "Condensed caps", spec: { content: "Condensed energy", fontFamily: "Oswald", fontSize: 90, fontWeight: 600, uppercase: true, letterSpacing: 4 } },
  { label: "Script flourish", spec: { content: "With a flourish", fontFamily: "Lobster", fontSize: 100, fontWeight: 400 } },
  { label: "Handwritten note", spec: { content: "Written by hand", fontFamily: "Caveat", fontSize: 90, fontWeight: 700 } },
  { label: "Signature", spec: { content: "Sign here", fontFamily: "Satisfy", fontSize: 84, fontWeight: 400 } },
  { label: "Retro casual", spec: { content: "Retro vibes", fontFamily: "Pacifico", fontSize: 90, fontWeight: 400 } },
  { label: "Terminal mono", spec: { content: "> run the numbers", fontFamily: "JetBrains Mono", fontSize: 56, fontWeight: 700 } },
  { label: "Typewriter", spec: { content: "Chapter one. It began quietly.", fontFamily: "Space Mono", fontSize: 52, fontWeight: 400 } },
];

const EFFECT_TEXTS: { label: string; spec: TextSpec; previewStyle?: Record<string, string> }[] = [
  { label: "Shadow text", spec: { content: "Soft shadow", fontFamily: "Montserrat", fontSize: 100, fontWeight: 800, effect: { type: "shadow" } },
    previewStyle: { textShadow: "2px 3px 4px rgba(0,0,0,0.4)" } },
  { label: "Lifted text", spec: { content: "Floating high", fontFamily: "Poppins", fontSize: 100, fontWeight: 800, effect: { type: "lift" } },
    previewStyle: { textShadow: "0 6px 10px rgba(0,0,0,0.35)" } },
  { label: "Outlined text", spec: { content: "Crisp outline", fontFamily: "Archivo Black", fontSize: 100, fontWeight: 400, color: "#17171c", effect: { type: "outline", color: "#8b5cf6" } },
    previewStyle: { textShadow: "1px 0 0 #8b5cf6, -1px 0 0 #8b5cf6, 0 1px 0 #8b5cf6, 0 -1px 0 #8b5cf6" } },
  { label: "Hollow text", spec: { content: "Hollow", fontFamily: "Archivo Black", fontSize: 110, fontWeight: 400, uppercase: true, effect: { type: "hollow" } },
    previewStyle: { WebkitTextStroke: "1px #17171c", color: "transparent" } },
  { label: "Highlight marker", spec: { content: "Highlighted", fontFamily: "Space Grotesk", fontSize: 80, fontWeight: 700, effect: { type: "background", color: "#d7ff3f" } },
    previewStyle: { background: "#d7ff3f", padding: "0 8px", borderRadius: "4px" } },
  { label: "Neon glow", spec: { content: "Neon nights", fontFamily: "Space Grotesk", fontSize: 100, fontWeight: 700, color: "#38e1ff", effect: { type: "shadow", color: "#38e1ff" } },
    previewStyle: { color: "#38e1ff", textShadow: "0 0 8px #38e1ff" } },
  { label: "Ghost watermark", spec: { content: "Draft", fontFamily: "Anton", fontSize: 260, fontWeight: 400, uppercase: true, opacity: 0.1, width: 1500 },
    previewStyle: { opacity: "0.25" } },
  { label: "Vertical text", spec: { content: "Sideways", fontFamily: "Oswald", fontSize: 64, fontWeight: 600, uppercase: true, letterSpacing: 8, rotation: -90, width: 700 },
    previewStyle: { writingMode: "vertical-rl", fontSize: "13px", letterSpacing: "2px" } },
];

const ANIMATED_TEXTS: { label: string; spec: TextSpec }[] = [
  { label: "Typewriter headline", spec: { content: "Watch me type out.", fontFamily: "Space Grotesk", fontSize: 90, fontWeight: 700, animation: { type: "typewriter", durationMs: 1400, delayMs: 0 } } },
  { label: "Fade-in headline", spec: { content: "I fade in gently", fontFamily: "Space Grotesk", fontSize: 90, fontWeight: 700, animation: { type: "fade", durationMs: 900, delayMs: 0 } } },
  { label: "Rising headline", spec: { content: "I rise into place", fontFamily: "Space Grotesk", fontSize: 90, fontWeight: 700, animation: { type: "rise", durationMs: 800, delayMs: 0 } } },
  { label: "Popping headline", spec: { content: "I pop!", fontFamily: "Poppins", fontSize: 90, fontWeight: 800, animation: { type: "pop", durationMs: 600, delayMs: 0 } } },
];

const LIST_TEXTS: { label: string; spec: TextSpec }[] = [
  { label: "Bullet list", spec: { content: "\u2022  First point lands here\n\u2022  Second point follows\n\u2022  Third point wraps up", fontFamily: "Inter", fontSize: 34, fontWeight: 400, align: "left", lineHeight: 1.7 } },
  { label: "Numbered list", spec: { content: "1.  First step\n2.  Second step\n3.  Third step", fontFamily: "Inter", fontSize: 34, fontWeight: 400, align: "left", lineHeight: 1.7 } },
  { label: "Checklist", spec: { content: "\u2713  Already done\n\u2713  Also finished\n\u25cb  Still pending", fontFamily: "Inter", fontSize: 34, fontWeight: 400, align: "left", lineHeight: 1.7 } },
];

/* ---- combos: multi-element compositions, grouped on insert ---- */

function shapePart(kind: ShapeKind, cx: number, cy: number, width: number, height: number, fill: string, cornerRadius = 0) {
  return {
    id: newId(), type: "shape" as const, shapeKind: kind,
    x: cx - width / 2, y: cy - height / 2, width, height,
    rotation: 0, opacity: 1, fill, stroke: "transparent", strokeWidth: 0, cornerRadius,
  };
}

/* miniature live previews — each renders the composition's actual fonts,
   layout and colors scaled down, like the combination cards in pro tools. */
const pvCol: React.CSSProperties = { display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center", width: "100%", gap: 2 };
const pvRow: React.CSSProperties = { display: "flex", alignItems: "center", justifyContent: "center", width: "100%", gap: 8 };

const COMBOS: { label: string; desc: string; preview: React.ReactNode; build: (docW: number, docH: number) => readonly Element[] }[] = [
  {
    label: "Hero stack", desc: "eyebrow + display heading + body",
    preview: (
      <span style={{ ...pvCol, gap: 3 }}>
        <span style={{ fontFamily: "Space Grotesk", fontSize: 6, fontWeight: 700, letterSpacing: 2.5, color: "#8b5cf6", textTransform: "uppercase" }}>Your tagline here</span>
        <span style={{ fontFamily: "Bebas Neue", fontSize: 19, lineHeight: 1.1, textTransform: "uppercase", letterSpacing: 1, whiteSpace: "nowrap" }}>The big idea</span>
        <span style={{ fontFamily: "Inter", fontSize: 6.5, color: "#8a8a94" }}>One sentence that explains everything clearly.</span>
      </span>
    ),
    build: (w, h) => {
      const cy = h / 2;
      return [
        textElement({ content: "Your tagline here", fontFamily: "Space Grotesk", fontSize: 26, fontWeight: 700, uppercase: true, letterSpacing: 6, color: "#8b5cf6" }, 0, cy - 210, w),
        textElement({ content: "The big idea", fontFamily: "Bebas Neue", fontSize: 170, fontWeight: 400, uppercase: true, width: 1400 }, 0, cy - 40, w),
        textElement({ content: "One sentence that explains everything clearly and concisely.", fontFamily: "Inter", fontSize: 32, fontWeight: 400, color: "#55555f" }, 0, cy + 150, w),
      ];
    },
  },
  {
    label: "Quote + attribution", desc: "serif quote with credit line",
    preview: (
      <span style={{ ...pvCol, gap: 3 }}>
        <span style={{ fontFamily: "Playfair Display", fontSize: 10.5, fontStyle: "italic", lineHeight: 1.25 }}>{"\u201cDesign is intelligence made visible.\u201d"}</span>
        <span style={{ fontFamily: "Space Grotesk", fontSize: 6, fontWeight: 700, letterSpacing: 2, color: "#8b5cf6", textTransform: "uppercase" }}>Alina Brandon</span>
      </span>
    ),
    build: (w, h) => {
      const cy = h / 2;
      return [
        textElement({ content: "\u201cDesign is intelligence made visible.\u201d", fontFamily: "Playfair Display", fontSize: 60, fontWeight: 500, italic: true }, 0, cy - 40, w),
        textElement({ content: "Alina Brandon", fontFamily: "Space Grotesk", fontSize: 24, fontWeight: 700, uppercase: true, letterSpacing: 5, color: "#8b5cf6" }, 0, cy + 110, w),
      ];
    },
  },
  {
    label: "Stat block", desc: "giant number + label",
    preview: (
      <span style={{ ...pvCol, gap: 1 }}>
        <span style={{ fontFamily: "Archivo Black", fontSize: 26, lineHeight: 1, color: "#8b5cf6" }}>98%</span>
        <span style={{ fontFamily: "Space Grotesk", fontSize: 6, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" }}>Customer satisfaction</span>
      </span>
    ),
    build: (w, h) => {
      const cy = h / 2;
      return [
        textElement({ content: "98%", fontFamily: "Archivo Black", fontSize: 240, fontWeight: 400, color: "#8b5cf6" }, 0, cy - 60, w),
        textElement({ content: "Customer satisfaction", fontFamily: "Space Grotesk", fontSize: 30, fontWeight: 700, uppercase: true, letterSpacing: 5 }, 0, cy + 160, w),
      ];
    },
  },
  {
    label: "Call-to-action button", desc: "button shape + label",
    preview: (
      <span style={pvRow}>
        <span style={{ background: "#8b5cf6", color: "#fff", borderRadius: 8, padding: "6px 18px", fontFamily: "Space Grotesk", fontSize: 10, fontWeight: 700 }}>Get started</span>
      </span>
    ),
    build: (w, h) => {
      const cy = h / 2;
      return [
        shapePart("rect", w / 2, cy, 520, 120, "#8b5cf6", 30),
        textElement({ content: "Get started", fontFamily: "Space Grotesk", fontSize: 44, fontWeight: 700, color: "#ffffff", width: 520, height: 120 }, 0, cy, w),
      ];
    },
  },
  {
    label: "Sale badge", desc: "burst + bold offer",
    preview: (
      <span style={{ ...pvRow, position: "relative" }}>
        <svg viewBox="0 0 44 44" width="46" height="46" aria-hidden="true" style={{ flexShrink: 0 }}>
          <path d="M22 4l2.5 5.2 5.4-1.8.8 5.7 5.7.8-1.8 5.4L39 22l-4.4 2.7 1.8 5.4-5.7.8-.8 5.7-5.4-1.8L22 40l-2.5-5.2-5.4 1.8-.8-5.7-5.7-.8 1.8-5.4L5 22l4.4-2.7-1.8-5.4 5.7-.8.8-5.7 5.4 1.8z" fill="#ff5c8a" />
        </svg>
        <span style={{ position: "absolute", fontFamily: "Anton", fontSize: 10, color: "#fff", letterSpacing: 0.5 }}>SALE</span>
      </span>
    ),
    build: (w, h) => {
      const cy = h / 2;
      return [
        shapePart("burst", w / 2, cy, 420, 420, "#ff5c8a"),
        textElement({ content: "SALE", fontFamily: "Anton", fontSize: 110, fontWeight: 400, color: "#ffffff", uppercase: true, width: 420, height: 200 }, 0, cy, w),
      ];
    },
  },
  {
    label: "Section divider", desc: "rules + small caps label",
    preview: (
      <span style={pvRow}>
        <span style={{ flex: 1, height: 1.5, background: "#c9c9d4", borderRadius: 1 }} />
        <span style={{ fontFamily: "Space Grotesk", fontSize: 7.5, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase", whiteSpace: "nowrap" }}>Chapter two</span>
        <span style={{ flex: 1, height: 1.5, background: "#c9c9d4", borderRadius: 1 }} />
      </span>
    ),
    build: (w, h) => {
      const cy = h / 2;
      return [
        shapePart("rect", w / 2 - 420, cy, 300, 5, "#c9c9d4"),
        textElement({ content: "Chapter two", fontFamily: "Space Grotesk", fontSize: 30, fontWeight: 700, uppercase: true, letterSpacing: 6, width: 460, height: 60 }, 0, cy, w),
        shapePart("rect", w / 2 + 420, cy, 300, 5, "#c9c9d4"),
      ];
    },
  },
  {
    label: "Price drop", desc: "struck old price + bold new one",
    preview: (
      <span style={{ ...pvCol, gap: 0 }}>
        <span style={{ fontFamily: "Inter", fontSize: 9, color: "#9a9aa5", textDecoration: "line-through" }}>{"\u20ac49"}</span>
        <span style={{ fontFamily: "Archivo Black", fontSize: 22, lineHeight: 1.1, color: "#8b5cf6" }}>{"\u20ac29"}</span>
        <span style={{ fontFamily: "Space Grotesk", fontSize: 5.5, fontWeight: 700, letterSpacing: 2, textTransform: "uppercase" }}>Limited time</span>
      </span>
    ),
    build: (w, h) => {
      const cy = h / 2;
      return [
        textElement({ content: "\u20ac49", fontFamily: "Inter", fontSize: 48, fontWeight: 400, color: "#9a9aa5", strikethrough: true }, 0, cy - 150, w),
        textElement({ content: "\u20ac29", fontFamily: "Archivo Black", fontSize: 150, fontWeight: 400, color: "#8b5cf6" }, 0, cy, w),
        textElement({ content: "Limited time", fontFamily: "Space Grotesk", fontSize: 26, fontWeight: 700, uppercase: true, letterSpacing: 5 }, 0, cy + 160, w),
      ];
    },
  },
  {
    label: "Retro echo", desc: "three-layer depth type",
    preview: (
      <span style={pvRow}>
        <span style={{ fontFamily: "Alfa Slab One", fontSize: 20, color: "#17171c", textShadow: "2.5px 2.5px 0 #ff6b7a, 5px 5px 0 #b58cff" }}>Echo</span>
      </span>
    ),
    build: (w, h) => {
      const cy = h / 2;
      const spec = { content: "Echo", fontFamily: "Alfa Slab One", fontSize: 170, fontWeight: 400, width: 1100 } as const;
      return [
        textElement({ ...spec, color: "#b58cff" }, 16, cy + 16, w),
        textElement({ ...spec, color: "#ff6b7a" }, 8, cy + 8, w),
        textElement({ ...spec, color: "#17171c" }, 0, cy, w),
      ];
    },
  },
  {
    label: "Glitch", desc: "rgb-split layered type",
    preview: (
      <span style={pvRow}>
        <span style={{ fontFamily: "Archivo Black", fontSize: 17, textTransform: "uppercase", color: "#17171c", textShadow: "-2px 0 0 #ff2d55, 2px 0 0 #00e5ff" }}>Glitch</span>
      </span>
    ),
    build: (w, h) => {
      const cy = h / 2;
      const spec = { content: "Glitch", fontFamily: "Archivo Black", fontSize: 150, fontWeight: 400, uppercase: true, width: 1100 } as const;
      return [
        textElement({ ...spec, color: "#ff2d55" }, -9, cy, w),
        textElement({ ...spec, color: "#00e5ff" }, 9, cy, w),
        textElement({ ...spec, color: "#17171c" }, 0, cy, w),
      ];
    },
  },
  {
    label: "Heading pair", desc: "serif + script contrast",
    preview: (
      <span style={{ ...pvCol, gap: 0 }}>
        <span style={{ fontFamily: "Playfair Display", fontSize: 10, fontWeight: 500 }}>The art of</span>
        <span style={{ fontFamily: "Lobster", fontSize: 17, lineHeight: 1.2, color: "#8b5cf6" }}>simplicity</span>
      </span>
    ),
    build: (w, h) => {
      const cy = h / 2;
      return [
        textElement({ content: "The art of", fontFamily: "Playfair Display", fontSize: 80, fontWeight: 500 }, 0, cy - 90, w),
        textElement({ content: "simplicity", fontFamily: "Lobster", fontSize: 120, fontWeight: 400, color: "#8b5cf6" }, 0, cy + 60, w),
      ];
    },
  },
];

/** Every google family referenced by the catalog — batched into one preview load. */
const TEXT_CATALOG_FAMILIES = [
  ...BASIC_TEXTS, ...FONT_STYLES, ...EFFECT_TEXTS, ...ANIMATED_TEXTS, ...LIST_TEXTS,
].map((item) => item.spec.fontFamily);

function TextPanel() {
  useEffect(() => {
    preloadFontPreviews(TEXT_CATALOG_FAMILIES);
  }, []);

  const renderSpecButton = (label: string, spec: TextSpec, previewStyle?: Record<string, string>) => (
    <button key={label} type="button" className="ed-text-btn" onClick={() => insertTextSpec(spec)}>
      <span style={{
        fontFamily: spec.fontFamily,
        fontSize: spec.fontSize >= 90 ? 20 : spec.fontSize >= 50 ? 16 : 13,
        fontWeight: spec.fontWeight,
        fontStyle: spec.italic ? "italic" : undefined,
        textTransform: spec.uppercase ? "uppercase" : undefined,
        letterSpacing: spec.letterSpacing ? Math.min(3, spec.letterSpacing / 3) : undefined,
        textDecoration: spec.strikethrough ? "line-through" : undefined,
        whiteSpace: "pre-line",
        ...previewStyle,
      } as React.CSSProperties}>
        {label.replace(/^Add (a |an )?/, "")}
      </span>
    </button>
  );

  return (
    <div className="ed-panel-list">
      <p className="ed-panel-hint">One click inserts — double-click text on the slide to edit it.</p>

      <div className="ed-panel-section">Basics</div>
      {BASIC_TEXTS.map((item) => renderSpecButton(item.label, item.spec))}

      <div className="ed-panel-section">Font styles</div>
      {FONT_STYLES.map((item) => renderSpecButton(item.label, item.spec))}

      <div className="ed-panel-section">Effects</div>
      {EFFECT_TEXTS.map((item) => renderSpecButton(item.label, item.spec, item.previewStyle))}

      <div className="ed-panel-section">Animated</div>
      {ANIMATED_TEXTS.map((item) => renderSpecButton(item.label, item.spec))}

      <div className="ed-panel-section">Lists</div>
      {LIST_TEXTS.map((item) => renderSpecButton(item.label, item.spec))}

      <div className="ed-panel-section">Text sets</div>
      {COMBOS.map((combo) => (
        <button
          key={combo.label}
          type="button"
          className="ed-text-btn ed-text-combo"
          onClick={() => insertCombo(combo.build)}
          title={`${combo.label} — ${combo.desc}`}
          aria-label={`Insert ${combo.label}: ${combo.desc}`}
        >
          {combo.preview}
        </button>
      ))}
    </div>
  );
}

const PANEL_WIDTH_KEY = "glybette.panelWidth";
const PANEL_MIN = 236;
const PANEL_MAX = 560;

/** Manual panel widening — users browsing dense media grids need more
 *  columns than the default rail affords. Drag the edge handle; the width
 *  persists across sessions. */
function usePanelWidth() {
  const [width, setWidth] = useState(() => {
    const saved = Number(localStorage.getItem(PANEL_WIDTH_KEY));
    return saved >= PANEL_MIN && saved <= PANEL_MAX ? saved : PANEL_MIN;
  });
  const dragState = useRef<{ startX: number; startWidth: number } | null>(null);
  // ref mirror so the drag handlers never go stale mid-gesture
  const widthRef = useRef(width);
  // persisting here rather than in endDrag: the final pointermove's state
  // update may not have flushed when pointerup fires, so a ref read there
  // lags a few px behind the true end position. effects flush with the
  // authoritative width — the drag simply writes a few extra times.
  useEffect(() => {
    widthRef.current = width;
    localStorage.setItem(PANEL_WIDTH_KEY, String(width));
  }, [width]);

  // plain handlers — a drag strip re-rendering with its panel is nothing,
  // and skipping memoization keeps the closure over widthRef trivially correct
  const onPointerDown = (e: React.PointerEvent) => {
    dragState.current = { startX: e.clientX, startWidth: widthRef.current };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragState.current) return;
    const next = Math.min(PANEL_MAX, Math.max(PANEL_MIN, dragState.current.startWidth + (e.clientX - dragState.current.startX)));
    setWidth(next);
  };

  const endDrag = () => {
    if (!dragState.current) return;
    dragState.current = null;
    document.body.style.userSelect = "";
    document.body.style.cursor = "";
  };

  return { width, handleProps: { onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag } };
}

export function Sidebar({
  uploadsApi,
  brandApi,
  projectsApi,
  currentDocumentId,
}: {
  uploadsApi: UploadsApi;
  brandApi: ComponentProps<typeof BrandPanel>["api"];
  projectsApi: ProjectsApi;
  currentDocumentId: string | null;
}) {
  const panelWidth = usePanelWidth();
  const [tab, setTab] = useState<Tab | null>("templates");
  const toggle = (id: Tab) => setTab((cur) => (cur === id ? null : id));
  const addBlankPage = () => {
    const { doc, activePageId, mutate, setActivePage } = useDocumentStore.getState();
    if (!doc) return;
    // addPage already inserts the page — applying insertPage again would duplicate it
    const { doc: next, page } = addPage(doc, activePageId ?? undefined);
    mutate(() => next);
    setActivePage(page.id);
  };

  return (
    <div className="ed-side">
      <nav className="ed-rail" aria-label="Editor panels">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`ed-railbtn ${tab === t.id ? "is-active" : ""}`}
            onClick={() => toggle(t.id)}
          >
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
              <path d={t.icon} />
            </svg>
            <span>{t.label}</span>
          </button>
        ))}
        <button type="button" className="ed-railbtn ed-rail-add" onClick={addBlankPage} title="Add blank page">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>Page</span>
        </button>
      </nav>
      {tab && (
        <aside className={`ed-panel ed-panel-${tab}`} aria-label={`${tab} panel`} style={{ width: panelWidth.width }}>
          <div
            className="ed-panel-resize"
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize panel"
            title="Drag to resize"
            {...panelWidth.handleProps}
          />
          <div className="ed-panel-head">
            <strong>{TABS.find((t) => t.id === tab)?.label}</strong>
          </div>
          {tab === "templates" && <TemplatesPanel />}
          {tab === "elements" && <ElementsPanel />}
          {tab === "text" && <TextPanel />}
          {tab === "uploads" && <UploadsPanel api={uploadsApi} />}
          {tab === "brand" && <BrandPanel api={brandApi} uploadsApi={uploadsApi} />}
          {tab === "projects" && <ProjectsPanel api={projectsApi} currentDocumentId={currentDocumentId} />}
        </aside>
      )}
    </div>
  );
}
