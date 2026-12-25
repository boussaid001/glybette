/**
 * Pure SVG serialization of a slide page. No DOM, no framework — the output
 * is a string. Covers the vector+text subset of the document model; raster
 * images embed as-is, complex composites (tables/charts) flatten to nothing
 * and are reported so callers can fall back to raster export.
 */
import type { Element, SlidePage } from "../document/types";
import { encodeQr } from "../document/qr";

const esc = (s: string) =>
  s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");

/** Serialized page plus the list of element types that could not be vectorized. */
export type SvgResult = {
  readonly svg: string;
  readonly dropped: readonly string[];
};

const transform = (el: Element): string => {
  const parts: string[] = [`translate(${el.x + el.width / 2} ${el.y + el.height / 2})`];
  if (el.rotation) parts.push(`rotate(${el.rotation})`);
  if (el.flipX || el.flipY) parts.push(`scale(${el.flipX ? -1 : 1} ${el.flipY ? -1 : 1})`);
  parts.push(`translate(${-el.width / 2} ${-el.height / 2})`);
  return parts.join(" ");
};

const opacityAttr = (el: Element) => (el.opacity === 1 ? "" : ` opacity="${el.opacity}"`);

function serializeElement(el: Element): string | null {
  const t = transform(el);
  switch (el.type) {
    case "shape": {
      const common = `transform="${t}"${opacityAttr(el)}`;
      const stroke = el.strokeWidth > 0 ? ` stroke="${el.stroke}" stroke-width="${el.strokeWidth}"` : "";
      if (el.shapeKind === "rect") {
        return `<rect width="${el.width}" height="${el.height}" rx="${el.cornerRadius}" fill="${el.fill}"${stroke} ${common}/>`;
      }
      if (el.shapeKind === "ellipse") {
        return `<ellipse cx="${el.width / 2}" cy="${el.height / 2}" rx="${el.width / 2}" ry="${el.height / 2}" fill="${el.fill}"${stroke} ${common}/>`;
      }
      if (el.shapeKind === "triangle") {
        const pts = `${el.width / 2},0 ${el.width},${el.height} 0,${el.height}`;
        return `<polygon points="${pts}" fill="${el.fill}"${stroke} ${common}/>`;
      }
      // line-kind shape
      return `<line x1="0" y1="${el.height / 2}" x2="${el.width}" y2="${el.height / 2}" stroke="${el.fill}" stroke-width="${Math.max(1, el.strokeWidth || el.height)}" ${common}/>`;
    }
    case "line": {
      const dash = el.dash ? ` stroke-dasharray="${el.strokeWidth * 3} ${el.strokeWidth * 2}"` : "";
      const my = el.height / 2;
      return `<line x1="0" y1="${my}" x2="${el.width}" y2="${my}" stroke="${el.stroke}" stroke-width="${el.strokeWidth}"${dash} transform="${t}"${opacityAttr(el)}/>`;
    }
    case "text": {
      const content = el.uppercase ? el.content.toUpperCase() : el.content;
      const lines = content.split("\n");
      const deco: string[] = [];
      if (el.underline) deco.push("underline");
      if (el.strikethrough) deco.push("line-through");
      const anchor = el.align === "center" ? "middle" : el.align === "right" ? "end" : "start";
      const x = el.align === "center" ? el.width / 2 : el.align === "right" ? el.width : 0;
      const spans = lines
        .map((line, i) => `<tspan x="${x}" dy="${i === 0 ? 0 : el.fontSize * el.lineHeight}">${esc(line)}</tspan>`)
        .join("");
      const style = [
        `font-family:'${el.fontFamily}',sans-serif`,
        `font-size:${el.fontSize}px`,
        `font-weight:${el.fontWeight}`,
        el.italic ? "font-style:italic" : "",
        el.letterSpacing ? `letter-spacing:${el.letterSpacing}px` : "",
        deco.length ? `text-decoration:${deco.join(" ")}` : "",
      ].filter(Boolean).join(";");
      return `<text x="${x}" y="${el.fontSize * 0.8}" text-anchor="${anchor}" fill="${el.color}" style="${style}" transform="${t}"${opacityAttr(el)}>${spans}</text>`;
    }
    case "image": {
      if (!el.src.startsWith("data:") && !el.src.startsWith("http")) return null;
      return `<image href="${esc(el.src)}" width="${el.width}" height="${el.height}" preserveAspectRatio="${el.fit === "cover" ? "xMidYMid slice" : "xMidYMid meet"}" transform="${t}"${opacityAttr(el)}/>`;
    }
    case "qr": {
      const matrix = encodeQr(el.content);
      if (!matrix.length) return null;
      const cell = el.width / matrix.length;
      const rects: string[] = [];
      matrix.forEach((row, ry) => {
        row.forEach((on, rx) => {
          if (on) rects.push(`<rect x="${rx * cell}" y="${ry * cell}" width="${cell + 0.4}" height="${cell + 0.4}"/>`);
        });
      });
      return `<rect width="${el.width}" height="${el.height}" fill="${el.background}" transform="${t}"${opacityAttr(el)}/><g fill="${el.foreground}" transform="${t}"${opacityAttr(el)}>${rects.join("")}</g>`;
    }
    default:
      return null;
  }
}

/** Serialize one page to a standalone SVG document string. */
export function pageToSvg(page: SlidePage, width: number, height: number): SvgResult {
  const defs: string[] = [];
  const body: string[] = [];
  if (page.backgroundGradient) {
    const g = page.backgroundGradient;
    const rad = ((g.angle - 90) * Math.PI) / 180;
    const x2 = 0.5 + Math.cos(rad) / 2;
    const y2 = 0.5 + Math.sin(rad) / 2;
    defs.push(
      `<linearGradient id="bg" x1="${1 - x2}" y1="${1 - y2}" x2="${x2}" y2="${y2}"><stop offset="0" stop-color="${g.from}"/><stop offset="1" stop-color="${g.to}"/></linearGradient>`,
    );
    body.push(`<rect width="${width}" height="${height}" fill="url(#bg)"/>`);
  } else {
    body.push(`<rect width="${width}" height="${height}" fill="${page.background}"/>`);
  }
  const dropped = new Set<string>();
  for (const el of page.elements) {
    const out = serializeElement(el);
    if (out) body.push(out);
    else dropped.add(el.type);
  }
  const defsBlock = defs.length ? `<defs>${defs.join("")}</defs>` : "";
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">` +
    defsBlock + body.join("") + "</svg>";
  return { svg, dropped: [...dropped] };
}
