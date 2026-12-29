// Thin API client for the Glybette backend. Sessions live in HttpOnly
// cookies set by the server — nothing token-shaped is readable from JS.
// Same-origin in production (nginx proxies /api/), Vite dev proxy locally.
import { authFetch, warmSession } from "@core/session";

export { warmSession };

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

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const init: RequestInit = {
    method,
    credentials: "include",
    headers: { "Content-Type": "application/json" },
  };
  if (body !== undefined) init.body = JSON.stringify(body);
  // auth endpoints use plain fetch — a 401 there is final, and the refresh
  // endpoint must never retry through itself. everything else rides the
  // shared rotation primitive: expired access cookies heal invisibly.
  const res = path.startsWith("/auth/")
    ? await fetch(API + path, init)
    : await authFetch(API + path, init);
  if (res.status === 204) return undefined as T;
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

function post<T>(path: string, body?: unknown): Promise<T> {
  // empty-object body keeps the POST endpoints' expectations identical
  return request<T>("POST", path, body === undefined ? {} : body);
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
  const data = await request<{ user: SessionUser }>("POST", "/auth/refresh", {});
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

// ---- documents ----

export type DocumentMeta = {
  id: string;
  title: string;
  type: string;
  width: number;
  height: number;
  createdAt: string;
  updatedAt: string;
};

export type DocumentFull = DocumentMeta & { data: string; shareToken?: string };

export function listDocuments(): Promise<DocumentMeta[]> {
  return request<{ documents: DocumentMeta[] }>("GET", "/documents?limit=50")
    .then((d) => d.documents ?? []);
}

export function createDocument(body: {
  title: string;
  type: string;
  width: number;
  height: number;
  data: string;
}) {
  return request<{ document: DocumentFull }>("POST", "/documents", body).then(
    (r) => r.document,
  );
}

export function getDocument(id: string): Promise<DocumentFull> {
  return request<{ document: DocumentFull }>("GET", `/documents/${id}`).then((d) => d.document);
}

export function updateDocument(id: string, body: { title: string; data: string }) {
  return request<{ document: DocumentMeta }>("PUT", `/documents/${id}`, body);
}

export function deleteDocument(id: string) {
  return request<void>("DELETE", `/documents/${id}`);
}

// ---- sharing ----

export async function shareDocument(id: string, enable: boolean): Promise<string> {
  const data = await request<{ shareToken: string }>("PUT", `/documents/${id}/share`, { enable });
  return data.shareToken;
}

/** Public — no credentials, the share token is the capability. */
export async function getSharedDocument(token: string): Promise<DocumentFull> {
  const res = await fetch(`${API}/shared/${token}`);
  if (!res.ok) throw new ApiError("Shared design not found", res.status);
  const data = (await res.json()) as { document: DocumentFull };
  return data.document;
}

// ---- collaboration ----

export type CollaboratorInfo = {
  userId: string;
  role: "viewer" | "editor";
  email: string;
  name: string;
  avatarUrl?: string;
  createdAt: string;
};

export function listCollaborators(documentId: string): Promise<CollaboratorInfo[]> {
  return request<{ collaborators: CollaboratorInfo[] }>("GET", `/documents/${documentId}/collaborators`)
    .then((d) => d.collaborators ?? []);
}

export function removeCollaborator(documentId: string, userId: string) {
  return request<void>("DELETE", `/documents/${documentId}/collaborators/${userId}`);
}

export function createInvite(documentId: string, role: "viewer" | "editor", email = "") {
  return request<{ invite: { token: string; role: string; email: string } }>(
    "POST", `/documents/${documentId}/invites`, { role, email },
  ).then((r) => r.invite);
}

export function acceptInvite(token: string) {
  return request<{ document: DocumentMeta; role: "viewer" | "editor" }>(
    "POST", `/invites/${token}/accept`,
  );
}

export function listSharedWithMe(): Promise<DocumentMeta[]> {
  return request<{ documents: DocumentMeta[] }>("GET", "/documents/shared-with-me")
    .then((d) => d.documents ?? []);
}

// ---- uploads ----

export type UploadMeta = {
  id: string;
  filename: string;
  mime: string;
  size: number;
  url: string;
  createdAt: string;
};

export function listUploads(): Promise<UploadMeta[]> {
  return request<{ uploads: UploadMeta[] }>("GET", "/uploads")
    .then((d) => d.uploads ?? []);
}

export async function uploadFile(file: File): Promise<UploadMeta> {
  const form = new FormData();
  form.append("file", file);
  const res = await authFetch(`${API}/uploads`, {
    method: "POST",
    credentials: "include",
    body: form,
  });
  if (!res.ok) {
    const data = (await res.json().catch(() => ({}))) as { error?: string };
    throw new ApiError(data.error ?? "Upload failed", res.status);
  }
  const data = (await res.json()) as { upload: UploadMeta };
  return data.upload;
}

export function deleteUpload(id: string) {
  return request<void>("DELETE", `/uploads/${id}`);
}

export type BrandKit = {
  colors: string[];
  displayFont: string;
  bodyFont: string;
  logoUploadIds: string[];
};

export async function getBrandKit(): Promise<BrandKit> {
  const res = await request<{ brandKit: BrandKit }>("GET", "/brand-kit");
  return res.brandKit;
}

export async function putBrandKit(kit: BrandKit): Promise<BrandKit> {
  const res = await request<{ brandKit: BrandKit }>("PUT", "/brand-kit", kit);
  return res.brandKit;
}

export type VersionMeta = {
  id: string;
  label: string;
  createdAt: string;
  pages: number;
};

export async function listVersions(documentId: string): Promise<VersionMeta[]> {
  const res = await request<{ versions: VersionMeta[] }>("GET", `/documents/${documentId}/versions`);
  return res.versions;
}

export function milestoneVersion(documentId: string, label: string) {
  return request("POST", `/documents/${documentId}/versions`, { label });
}

export async function restoreVersion(documentId: string, versionId: string): Promise<string> {
  const res = await request<{ data: string }>("GET", `/documents/${documentId}/versions/${versionId}/restore`);
  return res.data;
}

export type CommentItem = {
  id: string;
  pageId: string;
  authorName: string;
  body: string;
  x: number;
  y: number;
  resolved: boolean;
  createdAt: string;
};

export async function listComments(documentId: string): Promise<CommentItem[]> {
  const res = await request<{ comments: CommentItem[] }>("GET", `/documents/${documentId}/comments`);
  return res.comments;
}

export async function addComment(documentId: string, body: { pageId: string; body: string; x: number; y: number }): Promise<CommentItem> {
  const res = await request<{ comment: CommentItem }>("POST", `/documents/${documentId}/comments`, body);
  return res.comment;
}

export function resolveComment(documentId: string, commentId: string, resolved: boolean) {
  return request("PUT", `/documents/${documentId}/comments/${commentId}`, { resolved });
}

export function deleteComment(documentId: string, commentId: string) {
  return request("DELETE", `/documents/${documentId}/comments/${commentId}`);
}
