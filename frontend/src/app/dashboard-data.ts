// Shared dashboard building blocks — types, data and the miniature scene art.
export type Tone = "peach" | "lilac" | "butter" | "mint" | "sky" | "rose" | "lime" | "ink";

// picsum.photos — stable CDN covers for the template gallery.
export const pic = (id: number) => `/templates/${id}.jpg`;

export type StartCard = { label: string; size: string; tone: Tone; scene: string };
export type Template = { label: string; tag: string; tone: Tone; img: number; ratio?: "tall" | "wide"; badge?: "pro" | "video" };
export const START_CARDS: StartCard[] = [
  { label: "Blank canvas", size: "1920 × 1080", tone: "ink", scene: "blank" },
  { label: "Presentation", size: "1920 × 1080", tone: "peach", scene: "slides" },
  { label: "Social post", size: "1080 × 1080", tone: "lilac", scene: "post" },
  { label: "Story", size: "1080 × 1920", tone: "rose", scene: "story" },
  { label: "Poster", size: "1080 × 1350", tone: "butter", scene: "poster" },
  { label: "Video scene", size: "1920 × 1080", tone: "sky", scene: "video" },
  { label: "Logo", size: "500 × 500", tone: "lime", scene: "logo" },
  { label: "Doc", size: "A4", tone: "mint", scene: "doc" },
];
