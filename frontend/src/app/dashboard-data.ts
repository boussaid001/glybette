// Shared dashboard building blocks — types, data and the miniature scene art.
export type Tone = "peach" | "lilac" | "butter" | "mint" | "sky" | "rose" | "lime" | "ink";

// picsum.photos — stable CDN covers for the template gallery.
export const pic = (id: number) => `/templates/${id}.jpg`;

export type StartCard = { label: string; size: string; tone: Tone; scene: string; w: number; h: number; cat: string };
export type Template = { label: string; tag: string; tone: Tone; img: number; ratio?: "tall" | "wide"; badge?: "pro" | "video" };
export const START_CARDS: StartCard[] = [
  { label: "Blank canvas", size: "1920 × 1080", tone: "ink", scene: "blank", w: 1920, h: 1080, cat: "slides" },
  { label: "Presentation", size: "1920 × 1080", tone: "peach", scene: "slides", w: 1920, h: 1080, cat: "slides" },
  { label: "Social post", size: "1080 × 1080", tone: "lilac", scene: "post", w: 1080, h: 1080, cat: "social" },
  { label: "Story", size: "1080 × 1920", tone: "rose", scene: "story", w: 1080, h: 1920, cat: "social" },
  { label: "Poster", size: "1080 × 1350", tone: "butter", scene: "poster", w: 1080, h: 1350, cat: "poster" },
  { label: "Video scene", size: "1920 × 1080", tone: "sky", scene: "video", w: 1920, h: 1080, cat: "video" },
  { label: "Logo", size: "500 × 500", tone: "lime", scene: "logo", w: 500, h: 500, cat: "logo" },
  { label: "Doc", size: "A4", tone: "mint", scene: "doc", w: 794, h: 1123, cat: "doc" },
];

// Which ChipArt scene represents a document type in the recent list.
export const TYPE_SCENE: Record<string, string> = {
  slides: "slides",
  social: "post",
  video: "video",
  poster: "poster",
  doc: "doc",
  wb: "blank",
  email: "doc",
  logo: "logo",
  photo: "blank",
  custom: "blank",
};
