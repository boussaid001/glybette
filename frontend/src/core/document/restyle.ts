/**
 * Deck restyling — remap every page's colors and fonts onto a target theme.
 * Pure operation: exact palette matches remap role-to-role (ink→ink,
 * accent→accent…); unknown colors fall back by luminance so foreign content
 * still lands in a sensible place. Fonts swap by size class — large display
 * sizes take the display face, everything else the body face.
 */
import type { PresentationDocument, SlidePage } from "./types";
import type { TemplateTheme } from "./templateFamilies";
import { THEMES } from "./templateFamilies";

const norm = (c: string) => c.trim().toLowerCase();

function luminance(hex: string): number {
  const m = /^#?([0-9a-f]{6})/i.exec(hex.trim());
  if (!m) return 0.5;
  const n = parseInt(m[1]!, 16);
  const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  return (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255;
}

type Role = "bg" | "paper" | "ink" | "muted" | "accent";

/** Which role a color plays in ANY known theme — exact match wins. */
function roleOf(color: string): Role | null {
  const c = norm(color);
  for (const theme of THEMES) {
    if (norm(theme.accent) === c) return "accent";
    if (norm(theme.ink) === c) return "ink";
    if (norm(theme.muted) === c) return "muted";
    if (norm(theme.bg) === c) return "bg";
    if (norm(theme.paper) === c) return "paper";
  }
  return null;
}

/** Map a color onto the target theme — role-preserving where known, luminance fallback otherwise. */
export function restyleColor(color: string, target: TemplateTheme, paperIsDark: boolean): string {
  const role = roleOf(color);
  if (role) return target[role];
  // foreign color: very dark or very light neutrals follow the ink/bg relationship,
  // saturated colors are preserved (they're deliberate brand statements)
  const lum = luminance(color);
  const saturated = !/^#?(?:([0-9a-f]{2})\1\1|.{0,3}?(#fff|#000|#111|#222|#333|#444|#555|#666|#777|#888|#999|#aaa|#bbb|#ccc|#ddd|#eee))/i.test(color);
  if (saturated) return color;
  if (lum < 0.25) return paperIsDark ? target.ink : target.ink;
  if (lum > 0.85) return target.dark ? target.paper : target.bg;
  return target.muted;
}

function restyleFont(fontFamily: string, fontSize: number, target: TemplateTheme): string {
  // display sizes (titles, numbers) take the display face; body text the body face
  if (fontSize >= 40) return target.fontDisplay;
  // small text keeps body face; never map a decorative face onto small text
  return fontFamily === "Playfair Display" || fontFamily === "Space Grotesk" ? target.fontBody : target.fontBody;
}

export function restyleDocument(doc: PresentationDocument, target: TemplateTheme): PresentationDocument {
  const mapColor = (c: string) => restyleColor(c, target, target.dark);
  return {
    ...doc,
    pages: doc.pages.map((page): SlidePage => {
      const paperDark = target.dark;
      const next: SlidePage = {
        ...page,
        // the page canvas always becomes the target canvas — role-guessing
        // white as ink (Bold color) must never yield a light "dark" slide
        background: target.bg,
        elements: page.elements.map((el) => {
          switch (el.type) {
            case "text":
              return {
                ...el,
                color: mapColor(el.color),
                fontFamily: restyleFont(el.fontFamily, el.fontSize, target),
              };
            case "shape":
              return { ...el, fill: mapColor(el.fill), stroke: el.stroke === "transparent" ? el.stroke : mapColor(el.stroke) };
            case "line":
              return { ...el, stroke: mapColor(el.stroke) };
            case "icon":
              return { ...el, color: mapColor(el.color) };
            case "table":
              return { ...el, headerFill: mapColor(el.headerFill), textColor: mapColor(el.textColor), borderColor: mapColor(el.borderColor) };
            case "chart":
              return { ...el, colors: el.colors.map((c, i) => (i === 0 ? target.accent : c)) };
            case "qr":
              return { ...el, foreground: mapColor(el.foreground), background: mapColor(el.background) };
            default:
              return el;
          }
        }),
      };
      void paperDark;
      return next;
    }),
  };
}
