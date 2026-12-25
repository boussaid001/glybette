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
  /** Multi-selection — order matters, the last entry is the "primary". */
  selectedIds: string[];
  /** Element currently being cropped — drives the crop dialog. */
  cropElementId: string | null;
  history: History;
  saveState: SaveState;
  revision: number;
  /** False in viewer-role collaboration — every mutation path no-ops. */
  editable: boolean;
  setEditable: (editable: boolean) => void;

  load: (doc: PresentationDocument) => void;
  unload: () => void;
  mutate: (fn: (doc: PresentationDocument) => PresentationDocument) => void;
  undo: () => void;
  redo: () => void;
  /** Replace or toggle the selection; additive = shift-click semantics. */
  select: (elementIds: string[] | string | null, additive?: boolean) => void;
  setActivePage: (pageId: string) => void;
  setSaveState: (state: SaveState) => void;
  setCropElementId: (id: string | null) => void;
}

/** Convenience selector — the primary (last-clicked) element id, or null. */
export function selectPrimaryId(s: { selectedIds: string[] }): string | null {
  return s.selectedIds[s.selectedIds.length - 1] ?? null;
}

export const useDocumentStore = create<DocumentStoreState>()((set, get) => ({
  doc: null,
  activePageId: null,
  selectedIds: [],
  cropElementId: null,
  history: createHistory(),
  saveState: "saved",
  revision: 0,
  editable: true,
  setEditable: (editable) => set({ editable }),

  load: (doc) =>
    set({
      doc,
      activePageId: doc.pages[0]?.id ?? null,
      selectedIds: [],
      history: createHistory(),
      saveState: "saved",
      revision: 0,
      editable: true,
    }),

  unload: () =>
    set({
      doc: null,
      activePageId: null,
      selectedIds: [],
      history: createHistory(),
      saveState: "saved",
      revision: 0,
    }),

  mutate: (fn) => {
    const { doc, history, revision, editable } = get();
    if (!doc || !editable) return;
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
    const { doc, history, revision, editable } = get();
    if (!doc || !editable || !canUndo(history)) return;
    const result = undoHistory(history, doc);
    if (!result) return;
    set({
      doc: result.doc,
      history: result.history,
      revision: revision + 1,
      saveState: "dirty",
      selectedIds: [],
    });
  },

  redo: () => {
    const { doc, history, revision, editable } = get();
    if (!doc || !editable || !canRedo(history)) return;
    const result = redoHistory(history, doc);
    if (!result) return;
    set({
      doc: result.doc,
      history: result.history,
      revision: revision + 1,
      saveState: "dirty",
      selectedIds: [],
    });
  },

  select: (elementIds, additive = false) => {
    if (elementIds === null) {
      set({ selectedIds: [] });
      return;
    }
    const incoming = Array.isArray(elementIds) ? elementIds : [elementIds];
    if (!additive) {
      set({ selectedIds: incoming });
      return;
    }
    const { selectedIds } = get();
    const next = [...selectedIds];
    for (const id of incoming) {
      const index = next.indexOf(id);
      if (index >= 0) next.splice(index, 1);
      else next.push(id);
    }
    set({ selectedIds: next });
  },
  setActivePage: (pageId) => set({ activePageId: pageId, selectedIds: [] }),
  setSaveState: (saveState) => set({ saveState }),
  setCropElementId: (cropElementId) => set({ cropElementId }),
}));

export function useCanUndo(): boolean {
  return useDocumentStore((s) => canUndo(s.history));
}

export function useCanRedo(): boolean {
  return useDocumentStore((s) => canRedo(s.history));
}

// Dev/test hook — lets E2E harnesses assert on document state, invisible in prod.
if (import.meta.env.DEV && typeof window !== "undefined") {
  (window as unknown as { __docStore: typeof useDocumentStore }).__docStore = useDocumentStore;
}
