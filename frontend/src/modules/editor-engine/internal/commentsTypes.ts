/** Injected comment/version APIs — composition-root owned, module-agnostic. */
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

export interface CommentsApi {
  list: (documentId: string) => Promise<CommentItem[]>;
  add: (documentId: string, body: { pageId: string; body: string; x: number; y: number }) => Promise<CommentItem>;
  resolve: (documentId: string, commentId: string, resolved: boolean) => Promise<unknown>;
  remove: (documentId: string, commentId: string) => Promise<unknown>;
}

export type VersionMeta = {
  id: string;
  label: string;
  createdAt: string;
  pages: number;
};

export interface VersionsApi {
  list: (documentId: string) => Promise<VersionMeta[]>;
  milestone: (documentId: string, label: string) => Promise<unknown>;
  restore: (documentId: string, versionId: string) => Promise<string>;
}
