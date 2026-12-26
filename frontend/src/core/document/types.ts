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
  /** Optional behavior flags — absent means false (backwards compatible). */
  readonly locked?: boolean;
  readonly flipX?: boolean;
  readonly flipY?: boolean;
  /** Members of the same logical group move/select together. */
  readonly groupId?: string;
  /** Entrance animation for playback — never affects editing render. */
  readonly animation?: {
    readonly type: "fade" | "rise" | "pan" | "pop" | "zoom" | "typewriter";
    readonly durationMs: number;
    readonly delayMs: number;
  };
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
  readonly italic?: boolean;
  readonly underline?: boolean;
  readonly strikethrough?: boolean;
  readonly uppercase?: boolean;
  readonly letterSpacing?: number;
  /** Visual effect — how it renders is a nodes.tsx concern. */
  readonly effect?: {
    readonly type: "none" | "shadow" | "lift" | "outline" | "hollow" | "background";
    readonly color?: string;
  };
};

export type ShapeKind =
  | "rect" | "ellipse" | "triangle" | "line"
  | "star" | "burst" | "heart" | "hexagon" | "diamond" | "pentagon"
  | "speech" | "chevron" | "arrowblock" | "lightning" | "cross"
  | "ring" | "halfcircle" | "blob" | "parallelogram";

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
  /** Explicit crop window in source-image pixels — overrides computed cover crop. */
  readonly crop?: { readonly x: number; readonly y: number; readonly width: number; readonly height: number };
  readonly filter?: "none" | "grayscale" | "sepia" | "vintage" | "warm" | "cool" | "dramatic";
  /** Shape mask — clips the image in render and export. */
  readonly frame?: "none" | "circle" | "rounded" | "diamond";
  readonly adjust?: {
    readonly brightness: number;
    readonly contrast: number;
    readonly saturation: number;
    readonly blur: number;
  };
};

export type IconElement = ElementBase & {
  readonly type: "icon";
  /** Key into the bundled icon set. */
  readonly icon: string;
  readonly color: string;
  /** Raw svg markup for external (iconify) icons — recolored at render. */
  readonly svg?: string;
};

export type LineElement = ElementBase & {
  readonly type: "line";
  readonly stroke: string;
  readonly strokeWidth: number;
  readonly dash?: boolean;
  readonly arrowStart?: boolean;
  readonly arrowEnd?: boolean;
  /** 0 = straight, positive = curved tension. */
  readonly tension?: number;
};

export type TableElement = ElementBase & {
  readonly type: "table";
  readonly rows: readonly (readonly string[])[];
  readonly headerFill: string;
  readonly borderColor: string;
  readonly textColor: string;
};

export type ChartElement = ElementBase & {
  readonly type: "chart";
  readonly chartType: "bar" | "barh" | "line" | "area" | "pie" | "donut" | "progress" | "gauge" | "radar" | "funnel";
  readonly labels: readonly string[];
  readonly values: readonly number[];
  readonly colors: readonly string[];
};

export type QrElement = ElementBase & {
  readonly type: "qr";
  readonly content: string;
  readonly foreground: string;
  readonly background: string;
};

export type VideoElement = ElementBase & {
  readonly type: "video";
  /** Local media url — acquisition downloads bytes server-side first. */
  readonly src: string;
  /** Poster frame rendered in export + static contexts. */
  readonly poster?: string;
  /** Playback state — videos start paused on the editing canvas. */
  readonly playing?: boolean;
  /** Silence the element — required for autoplay, standard for gifs. */
  readonly muted?: boolean;
  /** Restart at the end — the gif vernacular. */
  readonly loop?: boolean;
  /** Playback rate 0.25-2 — Canva's speed slider range. */
  readonly playbackRate?: number;
  /** Trim window in seconds — playback loops inside [trimStart, trimEnd]. */
  readonly trimStart?: number;
  readonly trimEnd?: number;
  readonly fit: "cover" | "contain";
};

export type Element = TextElement | ShapeElement | ImageElement | IconElement | LineElement | TableElement | ChartElement | QrElement | VideoElement;

export type SlidePage = {
  readonly id: string;
  readonly background: string;
  /** Optional gradient overrides flat background when present. */
  readonly backgroundGradient?: { readonly from: string; readonly to: string; readonly angle: number };
  /** Presenter notes — never rendered on the slide. */
  readonly notes?: string;
  /** Transition into this page during playback. */
  readonly transition?: { readonly type: "none" | "fade" | "slide" | "zoom" | "wipe"; readonly durationMs: number };
  /** Autoplay dwell time for this page. */
  readonly durationMs?: number;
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
  readonly v?: number;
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
