import { create } from "zustand";
import type { CommentItem, CommentsApi } from "./commentsTypes";

type CommentsState = {
  comments: CommentItem[];
  /** Pin-drop mode — the next canvas click places a comment. */
  placing: boolean;
  draftPin: { x: number; y: number } | null;
  panelOpen: boolean;
  load: (api: CommentsApi, documentId: string) => Promise<void>;
  add: (api: CommentsApi, documentId: string, body: { pageId: string; body: string; x: number; y: number }) => Promise<void>;
  resolve: (api: CommentsApi, documentId: string, commentId: string, resolved: boolean) => Promise<void>;
  remove: (api: CommentsApi, documentId: string, commentId: string) => Promise<void>;
  /** Realtime sync entry points — applied from collab websocket events. Idempotent
   *  because the author's own REST mutation already updated local state. */
  upsertRemote: (comment: CommentItem) => void;
  resolveRemote: (commentId: string, resolved: boolean) => void;
  removeRemote: (commentId: string) => void;
  setPlacing: (placing: boolean) => void;
  setDraftPin: (pin: { x: number; y: number } | null) => void;
  setPanelOpen: (open: boolean) => void;
};

export const useCommentsStore = create<CommentsState>((set, get) => ({
  comments: [],
  placing: false,
  draftPin: null,
  panelOpen: false,
  load: async (api, documentId) => {
    try {
      const comments = await api.list(documentId);
      set({ comments });
    } catch {
      set({ comments: [] });
    }
  },
  add: async (api, documentId, body) => {
    const comment = await api.add(documentId, body);
    set({ comments: [...get().comments, comment], draftPin: null, placing: false });
  },
  resolve: async (api, documentId, commentId, resolved) => {
    await api.resolve(documentId, commentId, resolved);
    set({
      comments: get().comments.map((c) => (c.id === commentId ? { ...c, resolved } : c)),
    });
  },
  remove: async (api, documentId, commentId) => {
    await api.remove(documentId, commentId);
    set({ comments: get().comments.filter((c) => c.id !== commentId) });
  },
  upsertRemote: (comment) => {
    const existing = get().comments;
    if (existing.some((c) => c.id === comment.id)) return;
    set({ comments: [...existing, comment] });
  },
  resolveRemote: (commentId, resolved) => {
    set({ comments: get().comments.map((c) => (c.id === commentId ? { ...c, resolved } : c)) });
  },
  removeRemote: (commentId) => {
    set({ comments: get().comments.filter((c) => c.id !== commentId) });
  },
  setPlacing: (placing) => set({ placing, draftPin: null }),
  setDraftPin: (pin) => set({ draftPin: pin }),
  setPanelOpen: (open) => set({ panelOpen: open }),
}));
