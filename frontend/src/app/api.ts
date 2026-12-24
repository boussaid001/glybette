// Thin API client for the Glybette backend. Sessions live in HttpOnly
// cookies set by the server — nothing token-shaped is readable from JS.
// Same-origin in production (nginx proxies /api/), Vite dev proxy locally.
const API = "/api/v1";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  provider: string;
  avatarUrl?: string;
};

export class ApiError extends Error {
  status: number;
  retryAfter: number | undefined;

  constructor(message: string, status: number, retryAfter?: number) {
    super(message);
    this.status = status;
    this.retryAfter = retryAfter;
  }
}

async function post<T>(path: string, body?: unknown): Promise<T> {
  const res = await fetch(API + path, {
    method: "POST",
    credentials: "include",
    headers: { "Content-Type": "application/json" },
    body: body === undefined ? "{}" : JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as {
    error?: string;
    retry_after?: number;
  } & T;
  if (!res.ok) {
    throw new ApiError(
      data.error ?? "Something went wrong, try again",
      res.status,
      data.retry_after,
    );
  }
  return data;
}

export function requestCode(email: string) {
  return post<{ sent: boolean }>("/auth/otp/request", { email });
}

export function verifyCode(email: string, code: string) {
  return post<{ user: SessionUser }>("/auth/otp/verify", { email, code });
}

export function login(email: string, password: string) {
  return post<{ user: SessionUser }>("/auth/login", { email, password });
}

export function oauthURL(provider: "google" | "github") {
  return `${API}/auth/oauth/${provider}`;
}

export async function me(): Promise<SessionUser> {
  const res = await fetch(`${API}/me`, { credentials: "include" });
  if (!res.ok) throw new Error("session invalid");
  const data = (await res.json()) as { user: SessionUser };
  return data.user;
}

// refresh rotates the cookie pair — called when the access cookie lapses.
export async function refresh(): Promise<SessionUser> {
  const data = await post<{ user: SessionUser }>("/auth/refresh");
  return data.user;
}

export async function logout() {
  await fetch(`${API}/auth/logout`, {
    method: "POST",
    credentials: "include",
  });
}

// meOrRefresh resolves the current user, rotating the pair once if needed.
export async function meOrRefresh(): Promise<SessionUser> {
  try {
    return await me();
  } catch {
    return refresh();
  }
}
