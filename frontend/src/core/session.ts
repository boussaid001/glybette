/**
 * Session rotation primitive shared by every API client layer (app/api.ts,
 * core/assets). Lives in core because cookies and rotation are platform
 * infrastructure, not application logic — and core modules must never
 * depend on the app shell.
 *
 * The access cookie expires long before the refresh cookie, so 401s are
 * routine. Every concurrent caller shares ONE refresh round-trip: the
 * backend rotates tokens single-use, and parallel refreshes would revoke
 * each other and eject the user mid-session. A completed rotation covers
 * stragglers within a short window, since their retry already carries the
 * fresh cookie.
 */

let inflightRefresh: Promise<void> | null = null;
let lastRefreshAt = 0;
const REFRESH_REUSE_WINDOW_MS = 5000;

async function rotateNow(): Promise<void> {
  const res = await fetch("/api/v1/auth/refresh", {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: "{}",
  });
  if (!res.ok) throw new Error("session expired");
}

export function refreshSession(): Promise<void> {
  if (Date.now() - lastRefreshAt < REFRESH_REUSE_WINDOW_MS) return Promise.resolve();
  if (!inflightRefresh) {
    inflightRefresh = rotateNow()
      .then(() => {
        lastRefreshAt = Date.now();
      })
      .finally(() => {
        inflightRefresh = null;
      });
  }
  return inflightRefresh;
}

/** proactive rotation — timers and focus handlers keep the pair warm so
 *  expired-token round-trips rarely happen in the first place */
export async function warmSession(): Promise<void> {
  try {
    await refreshSession();
  } catch {
    /* a genuinely dead session surfaces at the next boot guard instead */
  }
}

/**
 * fetch with one automatic rotation-and-retry on 401. Auth endpoints must
 * be called with plain fetch — a 401 there is final, and retrying refresh
 * through itself would loop. Callers keep their own error handling; this
 * only guarantees the call never fails purely because the access cookie
 * lapsed mid-session.
 */
export async function authFetch(input: string, init?: RequestInit): Promise<Response> {
  const withCreds: RequestInit = { credentials: "include", ...init };
  const res = await fetch(input, withCreds);
  if (res.status !== 401) return res;
  await refreshSession(); // throws when the session is truly dead — correct to surface
  return fetch(input, withCreds);
}
