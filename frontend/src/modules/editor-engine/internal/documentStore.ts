import { create } from "zustand";
import type { PresentationDocument } from "@core/document";
import {
  canRedo,
  canUndo,
  createHistory,
  record,
  redo as redoHistory,
  undo as undoHistory,
} from "@core/document";
import type { History } from "@core/document";

export type SaveState = "saved" | "dirty" | "saving" | "error";

/**
 * The editor's document state — the single source of truth inside the
 * workspace. Every mutation goes through `mutate`, which records history
 * and bumps `revision` so the autosave subscriber (wired in app/) knows
 * the document changed. Selection and the active page are ephemeral —
 * never persisted, never undoable.
 */
interface DocumentStoreState {
  doc: PresentationDocument | null;
  activePageId: string | null;
  selectedId: string | null;
  history: History;
  saveState: SaveState;
  revision: number;

  load: (doc: PresentationDocument) => void;
  unload: () => void;
  mutate: (fn: (doc: PresentationDocument) => PresentationDocument) => void;
  undo: () => void;
  redo: () => void;
  select: (elementId: string | null) => void;
  setActivePage: (pageId: string) => void;
  setSaveState: (state: SaveState) => void;
}

export const useDocumentStore = create<DocumentStoreState>()((set, get) => ({
  doc: null,
  activePageId: null,
  selectedId: null,
  history: createHistory(),
  saveState: "saved",
  revision: 0,

  load: (doc) =>
    set({
      doc,
      activePageId: doc.pages[0]?.id ?? null,
      selectedId: null,
      history: createHistory(),
      saveState: "saved",
      revision: 0,
    }),

  unload: () =>
    set({
      doc: null,
      activePageId: null,
      selectedId: null,
      history: createHistory(),
      saveState: "saved",
      revision: 0,
    }),

  mutate: (fn) => {
    const { doc, history, revision } = get();
    if (!doc) return;
    const next = fn(doc);
    if (next === doc) return;
    set({
      doc: next,
      history: record(history, doc),
      revision: revision + 1,
      saveState: "dirty",
    });
  },

  undo: () => {
    const { doc, history, revision } = get();
    if (!doc || !canUndo(history)) return;
    const result = undoHistory(history, doc);
    if (!result) return;
    set({
      doc: result.doc,
      history: result.history,
      revision: revision + 1,
      saveState: "dirty",
      selectedId: null,
    });
  },

  redo: () => {
    const { doc, history, revision } = get();
    if (!doc || !canRedo(history)) return;
    const result = redoHistory(history, doc);
    if (!result) return;
    set({
      doc: result.doc,
      history: result.history,
      revision: revision + 1,
      saveState: "dirty",
      selectedId: null,
    });
  },

  select: (elementId) => set({ selectedId: elementId }),
  setActivePage: (pageId) => set({ activePageId: pageId, selectedId: null }),
  setSaveState: (saveState) => set({ saveState }),
}));

export function useCanUndo(): boolean {
  return useDocumentStore((s) => canUndo(s.history));
}

export function useCanRedo(): boolean {
  return useDocumentStore((s) => canRedo(s.history));
}
