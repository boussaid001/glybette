// Thin API client for the Glybette backend. Same-origin in production
// (nginx proxies /api/), Vite dev proxy locally.
const API = "/api/v1";
const TOKEN_KEY = "glybette_token";

export type SessionUser = {
  id: string;
  email: string;
  name: string;
  role: "user" | "admin";
  provider: string;
};

export type Session = { token: string; user: SessionUser };

async function post<T>(path: string, body: unknown): Promise<T> {
  const res = await fetch(API + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string } & T;
  if (!res.ok) {
    throw new Error(data.error ?? "Something went wrong, try again");
  }
  return data;
}

export function requestCode(email: string) {
  return post<{ sent: boolean }>("/auth/otp/request", { email });
}

export function verifyCode(email: string, code: string) {
  return post<Session>("/auth/otp/verify", { email, code });
}

export function oauthURL(provider: "google" | "github") {
  return `${API}/auth/oauth/${provider}`;
}

export async function me(token: string): Promise<SessionUser> {
  const res = await fetch(`${API}/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  if (!res.ok) throw new Error("session invalid");
  const data = (await res.json()) as { user: SessionUser };
  return data.user;
}

export function saveSession(session: Session) {
  localStorage.setItem(TOKEN_KEY, session.token);
  localStorage.setItem("glybette_user", JSON.stringify(session.user));
}

export function loadSession(): Session | null {
  const token = localStorage.getItem(TOKEN_KEY);
  const raw = localStorage.getItem("glybette_user");
  if (!token || !raw) return null;
  try {
    return { token, user: JSON.parse(raw) as SessionUser };
  } catch {
    return null;
  }
}

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem("glybette_user");
}
