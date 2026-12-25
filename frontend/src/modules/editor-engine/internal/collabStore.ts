import { create } from "zustand";

export type CollabRole = "owner" | "editor" | "viewer" | null;

/** The Canva-style mode lens: what the user is doing right now.
 *  edit = full editing, comment = read + pin comments, view = read-only. */
export type EditMode = "edit" | "comment" | "view";

export type Peer = {
  id: string;
  name: string;
  color: string;
  avatarUrl?: string | undefined;
  cursor?: { x: number; y: number; pageId: string } | undefined;
  selection?: string[] | undefined;
};

/**
 * Ephemeral collaboration state — never persisted, never undoable.
 * `role` gates the entire edit surface: viewers get a read-only workspace.
 */
interface CollabState {
  role: CollabRole;
  mode: EditMode;
  setMode: (mode: EditMode) => void;
  connected: boolean;
  self: { id: string; name: string; color: string } | null;
  peers: Peer[];
  setSession: (role: CollabRole, self: CollabState["self"], peers: Peer[]) => void;
  setConnected: (connected: boolean) => void;
  peerJoin: (peer: { id: string; name: string; color: string; avatarUrl?: string }) => void;
  peerLeave: (id: string) => void;
  peerPresence: (id: string, presence: { cursor?: Peer["cursor"]; selection?: string[] }) => void;
  reset: () => void;
}

export const useCollabStore = create<CollabState>()((set) => ({
  role: null,
  mode: "edit",
  setMode: (mode) => set({ mode }),
  connected: false,
  self: null,
  peers: [],

  setSession: (role, self, peers) => set({ role, self, peers, connected: true }),
  setConnected: (connected) => set({ connected }),

  peerJoin: (peer) =>
    set((s) => ({
      peers: s.peers.some((p) => p.id === peer.id) ? s.peers : [...s.peers, peer],
    })),

  peerLeave: (id) => set((s) => ({ peers: s.peers.filter((p) => p.id !== id) })),

  peerPresence: (id, presence) =>
    set((s) => ({
      peers: s.peers.map((p) =>
        p.id === id
          ? {
              ...p,
              ...(presence.cursor !== undefined ? { cursor: presence.cursor ?? undefined } : {}),
              ...(presence.selection !== undefined ? { selection: presence.selection ?? undefined } : {}),
            }
          : p,
      ),
    })),

  reset: () => set({ role: null, connected: false, self: null, peers: [] }),
}));

/** True when the local user may mutate the document — role AND mode gate. */
export function selectCanEdit(s: { role: CollabRole; mode?: EditMode }): boolean {
  const roleOk = s.role === "owner" || s.role === "editor" || s.role === null;
  return roleOk && (s.mode === undefined || s.mode === "edit");
}
