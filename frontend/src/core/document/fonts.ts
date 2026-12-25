/**
 * The font catalog — curated across display, sans, serif and handwriting
 * so the picker covers Canva's range without a thousand entries. System
 * fonts load free; Google fonts are injected on demand by the loader.
 */

export type FontEntry = {
  readonly family: string;
  readonly category: "sans" | "serif" | "display" | "handwriting" | "mono";
  /** Google Fonts family param — absent means system font, no loading. */
  readonly google?: string;
  readonly weights: readonly number[];
};

export const FONT_CATALOG: readonly FontEntry[] = [
  { family: "Inter", category: "sans", weights: [400, 500, 600, 700, 800] },
  { family: "Arial", category: "sans", weights: [400, 700] },
  { family: "Helvetica", category: "sans", weights: [400, 700] },
  { family: "Georgia", category: "serif", weights: [400, 700] },
  { family: "Times New Roman", category: "serif", weights: [400, 700] },
  { family: "Courier New", category: "mono", weights: [400, 700] },
  { family: "Montserrat", category: "sans", google: "Montserrat:wght@400;500;600;700;800", weights: [400, 500, 600, 700, 800] },
  { family: "Poppins", category: "sans", google: "Poppins:wght@400;500;600;700;800", weights: [400, 500, 600, 700, 800] },
  { family: "Roboto", category: "sans", google: "Roboto:wght@400;500;700;900", weights: [400, 500, 700, 900] },
  { family: "Open Sans", category: "sans", google: "Open+Sans:wght@400;600;700;800", weights: [400, 600, 700, 800] },
  { family: "Lato", category: "sans", google: "Lato:wght@400;700;900", weights: [400, 700, 900] },
  { family: "Oswald", category: "sans", google: "Oswald:wght@400;500;600;700", weights: [400, 500, 600, 700] },
  { family: "Raleway", category: "sans", google: "Raleway:wght@400;500;600;700;800", weights: [400, 500, 600, 700, 800] },
  { family: "Nunito", category: "sans", google: "Nunito:wght@400;600;700;800", weights: [400, 600, 700, 800] },
  { family: "Work Sans", category: "sans", google: "Work+Sans:wght@400;500;600;700", weights: [400, 500, 600, 700] },
  { family: "Rubik", category: "sans", google: "Rubik:wght@400;500;600;700", weights: [400, 500, 600, 700] },
  { family: "Playfair Display", category: "serif", google: "Playfair+Display:wght@400;500;600;700;800", weights: [400, 500, 600, 700, 800] },
  { family: "Merriweather", category: "serif", google: "Merriweather:wght@400;700;900", weights: [400, 700, 900] },
  { family: "Lora", category: "serif", google: "Lora:wght@400;500;600;700", weights: [400, 500, 600, 700] },
  { family: "Libre Baskerville", category: "serif", google: "Libre+Baskerville:wght@400;700", weights: [400, 700] },
  { family: "Bebas Neue", category: "display", google: "Bebas+Neue", weights: [400] },
  { family: "Anton", category: "display", google: "Anton", weights: [400] },
  { family: "Archivo Black", category: "display", google: "Archivo+Black", weights: [400] },
  { family: "Abril Fatface", category: "display", google: "Abril+Fatface", weights: [400] },
  { family: "Alfa Slab One", category: "display", google: "Alfa+Slab+One", weights: [400] },
  { family: "Lobster", category: "display", google: "Lobster", weights: [400] },
  { family: "Pacifico", category: "handwriting", google: "Pacifico", weights: [400] },
  { family: "Caveat", category: "handwriting", google: "Caveat:wght@400;700", weights: [400, 700] },
  { family: "Dancing Script", category: "handwriting", google: "Dancing+Script:wght@400;700", weights: [400, 700] },
  { family: "Satisfy", category: "handwriting", google: "Satisfy", weights: [400] },
  { family: "Space Mono", category: "mono", google: "Space+Mono:wght@400;700", weights: [400, 700] },
  { family: "JetBrains Mono", category: "mono", google: "JetBrains+Mono:wght@400;700", weights: [400, 700] },
];

export function findFont(family: string): FontEntry | undefined {
  return FONT_CATALOG.find((f) => f.family === family);
}

/** All Google families in one stylesheet URL — batching beats per-font links. */
export function googleFontsUrl(families: readonly string[]): string | null {
  const params = families
    .map((family) => {
      const entry = findFont(family);
      if (entry) return entry.google ?? null; // curated system fonts never hit the network
      // families outside the curated catalog come from the full Google Fonts
      // library — the generic family param loads their default weights
      return family.replace(/ /g, "+");
    })
    .filter((g): g is string => Boolean(g));
  if (params.length === 0) return null;
  const unique = [...new Set(params)];
  return `https://fonts.googleapis.com/css2?${unique.map((p) => `family=${p}`).join("&")}&display=swap`;
}

/** Font families present in a document payload — used to preload exactly what's needed. */
export function fontsInUse(pages: readonly { readonly elements: readonly { readonly type: string; readonly fontFamily?: string }[] }[]): string[] {
  const out = new Set<string>();
  for (const page of pages) {
    for (const el of page.elements) {
      if (el.type === "text" && el.fontFamily) out.add(el.fontFamily);
    }
  }
  return [...out];
}
