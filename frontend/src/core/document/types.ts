/**
 * The scene graph of a design document. Pure data — no framework, no DOM.
 * Everything the editor renders, saves and undoes is derived from these
 * types. The backend stores the serialized form opaquely.
 */

export type ElementBase = {
  readonly id: string;
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
  readonly rotation: number;
  readonly opacity: number;
};

export type TextElement = ElementBase & {
  readonly type: "text";
  readonly content: string;
  readonly fontFamily: string;
  readonly fontSize: number;
  readonly fontWeight: number;
  readonly color: string;
  readonly align: "left" | "center" | "right";
  readonly lineHeight: number;
};

export type ShapeKind = "rect" | "ellipse" | "triangle" | "line";

export type ShapeElement = ElementBase & {
  readonly type: "shape";
  readonly shapeKind: ShapeKind;
  readonly fill: string;
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly cornerRadius: number;
};

export type ImageElement = ElementBase & {
  readonly type: "image";
  readonly src: string;
  readonly fit: "cover" | "contain";
};

export type Element = TextElement | ShapeElement | ImageElement;

export type SlidePage = {
  readonly id: string;
  readonly background: string;
  /** z-order is array order — index 0 is the back. */
  readonly elements: readonly Element[];
};

export type PresentationDocument = {
  readonly id: string;
  readonly title: string;
  readonly width: number;
  readonly height: number;
  readonly pages: readonly SlidePage[];
};

/** Wire format stored in the backend `data` column. */
export type DocumentPayload = {
  readonly width: number;
  readonly height: number;
  readonly pages: readonly SlidePage[];
};

export const PRESENTATION_WIDTH = 1920;
export const PRESENTATION_HEIGHT = 1080;

export function newId(): string {
  // crypto.randomUUID everywhere except old test runtimes.
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `id-${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
}
