/**
 * CollabClient — the operation-sync bridge between the local document store
 * and the websocket relay. Design notes:
 *
 * - Local mutations are diffed (core/document/sync) and broadcast as patches;
 *   remote patches are applied element-wise and NEVER recorded into undo
 *   history nor re-broadcast (the applyingRemote flag breaks the cycle).
 * - Presence (cursor + selection) is throttled and ephemeral.
 * - Reconnect with backoff; the document store itself is authoritative,
 *   autosave persists regardless of socket health.
 */
import { applyPatch, diffDocs, type DocPatch, type PresentationDocument } from "@core/document";
import { useDocumentStore } from "./documentStore";
import { useCollabStore } from "./collabStore";
import { useCommentsStore } from "./commentsStore";
import type { CommentItem } from "./commentsTypes";

type ServerMessage = {
  type: string;
  role?: "owner" | "editor" | "viewer";
  patch?: DocPatch;
  presence?: { cursor?: { x: number; y: number; pageId: string } | null; selection?: string[] | null };
  from?: { id: string; name: string; color: string };
  self?: { id: string; name: string; color: string; avatarUrl?: string };
  peers?: { id: string; name: string; color: string; avatarUrl?: string }[];
  peer?: { id: string; name: string; color: string; avatarUrl?: string };
  data?: unknown;
};

export class CollabClient {
  private ws: WebSocket | null = null;
  private applyingRemote = false;
  private unsubscribeStore: (() => void) | null = null;
  private lastDoc: PresentationDocument | null = null;
  private reconnectTimer: ReturnType<typeof setTimeout> | null = null;
  private presenceThrottle: ReturnType<typeof setTimeout> | null = null;
  private pendingPresence: { cursor?: unknown; selection?: unknown } = {};
  private closed = false;

  private readonly documentId: string;

  constructor(documentId: string) {
    this.documentId = documentId;
  }

  connect() {
    this.closed = false;
    const proto = location.protocol === "https:" ? "wss" : "ws";
    const ws = new WebSocket(`${proto}://${location.host}/api/v1/ws/documents/${this.documentId}`);
    this.ws = ws;

    ws.onopen = () => {
      useCollabStore.getState().setConnected(true);
      this.subscribeStore();
    };
    ws.onmessage = (event) => this.handleMessage(event);
    ws.onclose = () => {
      useCollabStore.getState().setConnected(false);
      this.unsubscribeStore?.();
      this.unsubscribeStore = null;
      if (!this.closed) {
        this.reconnectTimer = setTimeout(() => this.connect(), 2000);
      }
    };
    ws.onerror = () => ws.close();
  }

  destroy() {
    this.closed = true;
    if (this.reconnectTimer) clearTimeout(this.reconnectTimer);
    this.unsubscribeStore?.();
    this.ws?.close();
    useCollabStore.getState().reset();
  }

  /** True while applying a remote patch — suppresses the broadcast loop. */
  get isApplyingRemote() {
    return this.applyingRemote;
  }

  private handleMessage(event: MessageEvent) {
    let msg: ServerMessage;
    try {
      msg = JSON.parse(event.data as string) as ServerMessage;
    } catch {
      return;
    }
    const collab = useCollabStore.getState();
    switch (msg.type) {
      case "welcome":
        collab.setSession(msg.role ?? "viewer", msg.self ?? null, msg.peers ?? []);
        this.lastDoc = useDocumentStore.getState().doc;
        break;
      case "peer-join":
        if (msg.peer) collab.peerJoin(msg.peer);
        break;
      case "peer-leave":
        if (msg.peer) collab.peerLeave(msg.peer.id);
        break;
      case "presence":
        if (msg.from && msg.presence) {
          collab.peerPresence(msg.from.id, {
            ...(msg.presence.cursor ? { cursor: msg.presence.cursor } : {}),
            ...(msg.presence.selection ? { selection: msg.presence.selection } : {}),
          });
        }
        break;
      case "patch":
        if (msg.patch) this.applyRemote(msg.patch);
        break;
      case "comment-added":
        useCommentsStore.getState().upsertRemote(msg.data as CommentItem);
        break;
      case "comment-resolved": {
        const d = msg.data as { id: string; resolved: boolean };
        if (d?.id) useCommentsStore.getState().resolveRemote(d.id, d.resolved);
        break;
      }
      case "comment-deleted": {
        const d = msg.data as { id: string };
        if (d?.id) useCommentsStore.getState().removeRemote(d.id);
        break;
      }
    }
  }

  private applyRemote(patch: DocPatch) {
    const store = useDocumentStore.getState();
    if (!store.doc) return;
    this.applyingRemote = true;
    try {
      const merged = applyPatch(store.doc, patch);
      // Remote edits bypass history: undo stays scoped to YOUR actions.
      useDocumentStore.setState({
        doc: merged,
        revision: store.revision + 1,
        saveState: "dirty",
      });
      this.lastDoc = merged;
    } finally {
      this.applyingRemote = false;
    }
  }

  private subscribeStore() {
    if (this.unsubscribeStore) return;
    this.lastDoc = useDocumentStore.getState().doc;
    this.unsubscribeStore = useDocumentStore.subscribe((state) => {
      if (this.applyingRemote) return;
      const prev = this.lastDoc;
      const next = state.doc;
      if (!prev || !next || prev === next) {
        this.lastDoc = next;
        return;
      }
      this.lastDoc = next;
      const patch = diffDocs(prev, next);
      if (patch) this.send({ type: "patch", patch });
    });
  }

  /** Throttled presence broadcast — cursor moves are high-frequency. */
  sendPresence(presence: { cursor?: { x: number; y: number; pageId: string } | null; selection?: string[] }) {
    this.pendingPresence = { ...this.pendingPresence, ...presence };
    if (this.presenceThrottle) return;
    this.presenceThrottle = setTimeout(() => {
      this.presenceThrottle = null;
      if (Object.keys(this.pendingPresence).length) {
        this.send({ type: "presence", presence: this.pendingPresence });
        this.pendingPresence = {};
      }
    }, 80);
  }

  private send(msg: unknown) {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(msg));
    }
  }
}

/** The one live session — the editor is single-instance per tab. */
let activeClient: CollabClient | null = null;

export function setActiveCollabClient(client: CollabClient | null) {
  activeClient = client;
}

export function broadcastPresence(presence: {
  cursor?: { x: number; y: number; pageId: string } | null;
  selection?: string[];
}) {
  activeClient?.sendPresence(presence);
}
