/**
 * Undo/redo as a snapshot stack over the whole document. Pages are small
 * (a few dozen elements at most) so full snapshots are cheap, correct by
 * construction and immune to inverse-patch drift — the classic trade in
 * editors of this size. Capped so memory stays bounded on long sessions.
 */
import type { PresentationDocument } from "./types";

const HISTORY_CAP = 100;

export type History = {
  readonly past: readonly PresentationDocument[];
  readonly future: readonly PresentationDocument[];
};

export function createHistory(): History {
  return { past: [], future: [] };
}

/**
 * Record a transition. `previous` is the document before the change; the
 * caller applies the change itself. Recording clears the redo branch.
 */
export function record(
  history: History,
  previous: PresentationDocument,
): History {
  const past = [...history.past, previous];
  return {
    past: past.length > HISTORY_CAP ? past.slice(past.length - HISTORY_CAP) : past,
    future: [],
  };
}

export function canUndo(history: History): boolean {
  return history.past.length > 0;
}

export function canRedo(history: History): boolean {
  return history.future.length > 0;
}

/** Returns the restored document and the new history, or undefined. */
export function undo(
  history: History,
  current: PresentationDocument,
): { doc: PresentationDocument; history: History } | undefined {
  if (history.past.length === 0) return undefined;
  const previous = history.past[history.past.length - 1]!;
  return {
    doc: previous,
    history: {
      past: history.past.slice(0, -1),
      future: [current, ...history.future],
    },
  };
}

export function redo(
  history: History,
  current: PresentationDocument,
): { doc: PresentationDocument; history: History } | undefined {
  if (history.future.length === 0) return undefined;
  const next = history.future[0]!;
  return {
    doc: next,
    history: {
      past: [...history.past, current],
      future: history.future.slice(1),
    },
  };
}
