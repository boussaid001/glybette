/**
 * Client for the backend asset catalogs — photos, illustrations, vectors,
 * GIFs and videos from Pixabay; icons from Iconify. All requests go through
 * the Go backend: provider keys never reach the browser, and search results
 * are cached server-side for 24h (a Pixabay terms requirement).
 */

export type AssetType = "photo" | "illustration" | "vector" | "gif" | "video";

export interface Asset {
  readonly id: string;
  readonly type: string;
  readonly thumbUrl: string;
  readonly fullUrl: string;
  readonly width: number;
  readonly height: number;
  readonly author: string;
  readonly source: string;
}

export interface IconResult {
  readonly prefix: string;
  readonly name: string;
  readonly full: string;
}

async function getJson<T>(path: string): Promise<T> {
  const res = await fetch(path, { credentials: "include" });
  if (!res.ok) throw new Error(`assets request failed: ${res.status}`);
  return res.json() as Promise<T>;
}

export async function searchAssets(
  query: string,
  type: AssetType | "all",
  page = 1,
): Promise<{ assets: Asset[]; configured: boolean }> {
  const params = new URLSearchParams({ q: query, type, page: String(page) });
  return getJson(`/api/v1/assets/search?${params}`);
}

export async function searchIcons(
  query: string,
  limit = 48,
  start = 0,
): Promise<{ icons: IconResult[]; total: number }> {
  const params = new URLSearchParams({ q: query, limit: String(limit), start: String(start) });
  return getJson<{ icons: IconResult[]; total: number }>(`/api/v1/assets/icons/search?${params}`);
}

/** proxied icon svg — recolorable once inline */
export function iconSvgUrl(prefix: string, name: string): string {
  return `/api/v1/assets/icons/svg/${prefix}/${name}`;
}

/**
 * Downloads an upstream asset into local storage at the moment a user places
 * it in a design — Pixabay forbids permanent hotlinking, and local bytes make
 * rendering, multiplayer sync and export independent of external CDNs.
 * Idempotent per URL server-side.
 */
export async function acquireAsset(url: string, name: string): Promise<{ id: string; url: string }> {
  const res = await fetch("/api/v1/assets/acquire", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ url, name }),
  });
  if (!res.ok) throw new Error("acquire failed");
  return res.json() as Promise<{ id: string; url: string }>;
}

/** playback url through the backend stream proxy — same-origin video bytes */
export function streamUrl(upstreamUrl: string): string {
  return `/api/v1/assets/stream?url=${encodeURIComponent(upstreamUrl)}`;
}

/** one round trip for a whole grid of icon vectors — the response carries
 *  inline svg markup keyed by prefix:name, rendered directly (fill follows
 *  currentColor, so tiles adapt to the theme automatically) */
export async function fetchIconBatch(fullNames: string[]): Promise<Record<string, string>> {
  if (!fullNames.length) return {};
  const res = await fetch("/api/v1/assets/icons/batch", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ icons: fullNames }),
  });
  if (!res.ok) throw new Error("icon batch failed");
  const data = (await res.json()) as { svgs: Record<string, string> };
  return data.svgs;
}
