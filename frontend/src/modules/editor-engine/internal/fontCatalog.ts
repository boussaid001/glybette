import { FONT_CATALOG } from "@core/document";

export type CatalogEntry = { family: string; category: string };

let cache: CatalogEntry[] | null = null;
let inflight: Promise<CatalogEntry[]> | null = null;

/** Full Google Fonts catalog via the backend proxy — falls back to the
 *  curated offline catalog so the picker is never empty. */
export function loadFontCatalog(): Promise<CatalogEntry[]> {
  if (cache) return Promise.resolve(cache);
  if (inflight) return inflight;
  inflight = fetch("/api/v1/fonts")
    .then((r) => (r.ok ? r.json() : Promise.reject(new Error(String(r.status)))))
    .then((data: { fonts?: CatalogEntry[] }) => {
      cache = Array.isArray(data.fonts) && data.fonts.length > 0 ? data.fonts : fallback();
      return cache;
    })
    .catch(() => {
      cache = fallback();
      return cache;
    });
  return inflight;
}

function fallback(): CatalogEntry[] {
  return FONT_CATALOG.map((f) => ({ family: f.family, category: f.category }));
}

// ---- lazy preview loader: one batched stylesheet per slice of families ----
const previewLoaded = new Set<string>();

function familyParam(family: string): string {
  return `family=${family.replace(/ /g, "+")}`;
}

/** Loads preview typefaces for a batch of families — no-ops for ones already
 *  fetched, so rows can call it freely as they scroll into view. */
export function preloadFontPreviews(families: readonly string[]) {
  const fresh = families.filter((f) => !previewLoaded.has(f));
  if (fresh.length === 0) return;
  for (const f of fresh) previewLoaded.add(f);
  // google's css2 api rejects oversized multi-family requests — small batches
  // are both reliable and start rendering before the whole slice arrives
  for (let i = 0; i < fresh.length; i += 8) {
    const batch = fresh.slice(i, i + 8);
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = `https://fonts.googleapis.com/css2?${batch.map(familyParam).join("&")}&display=swap`;
    document.head.appendChild(link);
  }
}

/** Ensures the editing typeface itself is loaded — arbitrary catalog fonts
 *  aren't in the curated catalog the workspace preloader knows. */
export function ensureFontLoaded(family: string) {
  if (previewLoaded.has(family)) return;
  preloadFontPreviews([family]);
}
