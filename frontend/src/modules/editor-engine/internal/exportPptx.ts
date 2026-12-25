/**
 * PPTX export — native PowerPoint mapping where the document model allows:
 * text stays editable text, shapes become preset geometry, images embed.
 * Composite elements (tables, charts, icons, qr) flatten to positioned
 * raster images captured from the live render — visual fidelity over
 * editability for things PowerPoint can't express.
 */
import type { PresentationDocument, Element as DocElement, SlidePage } from "@core/document";

type CaptureElement = (page: SlidePage, element: DocElement) => Promise<string | null>;

const PX_PER_IN = 96; // pptxgenjs works in inches; document units are css px at export scale 1

async function toDataUrl(src: string): Promise<string | null> {
  if (src.startsWith("data:")) return src;
  try {
    const res = await fetch(src);
    const blob = await res.blob();
    return await new Promise((resolve) => {
      const reader = new FileReader();
      reader.onload = () => resolve(reader.result as string);
      reader.onerror = () => resolve(null);
      reader.readAsDataURL(blob);
    });
  } catch {
    return null;
  }
}

const inch = (px: number) => px / PX_PER_IN;

export async function exportPptx(
  doc: PresentationDocument,
  pageIndexes: number[],
  captureElement: CaptureElement,
): Promise<void> {
  const { default: PptxGenJS } = await import("pptxgenjs");
  const pptx = new PptxGenJS();
  pptx.defineLayout({ name: "GLYBETTE", width: inch(doc.width), height: inch(doc.height) });
  pptx.layout = "GLYBETTE";

  for (const index of pageIndexes) {
    const page = doc.pages[index];
    if (!page) continue;
    const slide = pptx.addSlide();
    slide.background = { color: page.backgroundGradient?.from ?? page.background };

    for (const el of page.elements) {
      const box = { x: inch(el.x), y: inch(el.y), w: inch(el.width), h: inch(el.height) };
      const common = { ...box, rotate: el.rotation, transparency: Math.round((1 - el.opacity) * 100) };
      switch (el.type) {
        case "text": {
          slide.addText(el.uppercase ? el.content.toUpperCase() : el.content, {
            ...common,
            fontSize: el.fontSize * 0.75, // px → pt
            color: el.color.replace("#", ""),
            bold: el.fontWeight >= 600,
            italic: el.italic ?? false,
            align: el.align,
            lineSpacing: el.fontSize * el.lineHeight * 0.75,
            fontFace: el.fontFamily,
            ...(el.underline ? { underline: { style: "sng" as const } } : {}),
          });
          break;
        }
        case "shape": {
          const shapeName =
            el.shapeKind === "ellipse" ? "ellipse"
            : el.shapeKind === "triangle" ? "triangle"
            : el.shapeKind === "line" ? "line"
            : el.cornerRadius > 0 ? "roundRect" : "rect";
          slide.addShape(shapeName, {
            ...common,
            fill: { color: el.fill.replace("#", "") },
            ...(el.strokeWidth > 0 ? { line: { color: el.stroke.replace("#", ""), width: el.strokeWidth } } : {}),
          });
          break;
        }
        case "line": {
          slide.addShape("line", {
            x: inch(el.x), y: inch(el.y + el.height / 2), w: inch(el.width), h: 0,
            rotate: el.rotation,
            line: {
              color: el.stroke.replace("#", ""),
              width: el.strokeWidth,
              dashType: el.dash ? ("dash" as const) : ("solid" as const),
              endArrowType: el.arrowEnd ? ("triangle" as const) : ("none" as const),
              beginArrowType: el.arrowStart ? ("triangle" as const) : ("none" as const),
            },
          });
          break;
        }
        case "image": {
          const data = await toDataUrl(el.src);
          if (data) slide.addImage({ data, ...box, rotate: el.rotation });
          break;
        }
        default: {
          // composite types — flatten from the live render
          const png = await captureElement(page, el);
          if (png) slide.addImage({ data: png, ...box, rotate: el.rotation });
          break;
        }
      }
    }
  }

  const slug = doc.title.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "presentation";
  await pptx.writeFile({ fileName: `${slug}.pptx` });
}
