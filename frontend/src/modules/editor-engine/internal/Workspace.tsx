import { useCallback, useEffect, useRef, useState } from "react";
import { loadFontCatalog } from "./fontCatalog";
import type Konva from "konva";
import {
  duplicateElements,
  expandToGroups,
  findElement,
  groupElements,
  removeElements,
  reorderElement,
  reorderElementTo,
  serializeDocument,
  ungroupElements,
  updateElement,
  newId,
} from "@core/document";
import type { Element as DocElement, TextElement } from "@core/document";
import { ContextMenu } from "./ContextMenu";
import { AssistantPanel } from "./AssistantPanel";
import type { ContextMenuAction } from "./ContextMenu";
import { useCameraStore } from "./cameraStore";
import { useDocumentStore } from "./documentStore";
import { SlideCanvas } from "./SlideCanvas";
import { Topbar } from "./Topbar";
import { Sidebar } from "./Sidebar";
import { Filmstrip } from "./Filmstrip";
import { FloatingToolbar } from "./FloatingToolbar";
import { PresentMode } from "./PresentMode";
import { PagePreview } from "./PagePreview";
import { BottomBar } from "./BottomBar";
import { NotesPanel } from "./NotesPanel";
import { GridView } from "./GridView";
import { TimerWidget } from "./TimerWidget";
import { ShortcutsHelp } from "./ShortcutsHelp";
import { ShareDialog } from "./ShareDialog";
import type { CollabShareApi } from "./ShareDialog";
import { useFontLoader } from "./useFontLoader";
import { BackgroundChip } from "./BackgroundChip";
import { CropDialog } from "./CropDialog";
import type { UploadsApi } from "./UploadsPanel";
import type { BrandPanel } from "./BrandPanel";
import type { ProjectsApi } from "./ProjectsPanel";
import type { ComponentProps } from "react";
import { CommentsOverlay } from "./CommentsOverlay";
import { CommentsPanel } from "./CommentsPanel";
import { VersionHistoryPanel } from "./VersionHistoryPanel";
import { useCommentsStore } from "./commentsStore";
import type { CommentsApi, VersionsApi } from "./commentsTypes";
import { parsePayload } from "@core/document";
import { ExportDialog } from "./ExportDialog";
import type { ExportOptions } from "./ExportDialog";
import { exportPptx } from "./exportPptx";
import { recordVideo } from "./exportVideo";
import { pageToSvg } from "@core/export/svg";
import { VideoCapture } from "./VideoCapture";
import { CollabClient, setActiveCollabClient, broadcastPresence } from "./collabClient";
import { useCollabStore, selectCanEdit } from "./collabStore";
import { PresenceOverlay } from "./PresenceOverlay";

/**
 * The full editor workspace — topbar, sidebar, canvas, filmstrip. Owns the
 * cross-cutting orchestration: autosave (debounced, driven by store
 * revisions), keyboard shortcuts, inline text editing and the export
 * rasterizer. Persistence is injected from app/ so the module never imports
 * the composition root.
 */
export function EditorWorkspace({
  persist,
  onExit,
  onToggleShare,
  onDelete,
  onDuplicate,
  initialShareToken = null,
  uploadsApi,
  brandApi,
  projectsApi,
  currentDocumentId = null,
  commentsApi,
  versionsApi,
  collabShareApi,
}: {
  persist: (title: string, data: string) => Promise<void>;
  onExit: () => void;
  /** Toggles the public link; resolves to the token ("" when disabled). */
  onToggleShare: (enable: boolean) => Promise<string>;
  onDelete: () => void;
  onDuplicate: () => void;
  initialShareToken?: string | null;
  uploadsApi: UploadsApi;
  brandApi: ComponentProps<typeof BrandPanel>["api"];
  projectsApi: ProjectsApi;
  currentDocumentId?: string | null;
  commentsApi: CommentsApi;
  versionsApi: VersionsApi;
  collabShareApi?: CollabShareApi | undefined;
}) {
  const doc = useDocumentStore((s) => s.doc);
  const revision = useDocumentStore((s) => s.revision);
  const cropElementId = useDocumentStore((s) => s.cropElementId);
  useFontLoader();
  const collabRole = useCollabStore((s) => s.role);
  const editMode = useCollabStore((s) => s.mode);
  const collabPeers = useCollabStore((s) => s.peers);
  const collabConnected = useCollabStore((s) => s.connected);

  // warm the font catalog as soon as the editor mounts — the picker then
  // opens instantly instead of showing a dead loading state
  useEffect(() => {
    void loadFontCatalog();
  }, []);

  // ---- multiplayer session: connect when the document identity is known ----
  useEffect(() => {
    if (!currentDocumentId) return;
    const client = new CollabClient(currentDocumentId);
    setActiveCollabClient(client);
    client.connect();
    return () => {
      client.destroy();
      setActiveCollabClient(null);
      useDocumentStore.getState().setEditable(true);
    };
  }, [currentDocumentId]);

  // role gates the entire edit surface through the store's single choke point
  useEffect(() => {
    if (!collabConnected || !collabRole) return;
    useDocumentStore.getState().setEditable(selectCanEdit({ role: collabRole, mode: editMode }));
  }, [collabRole, collabConnected, editMode]);

  // selection broadcasts — presence for peer highlight outlines
  const selectedForPresence = useDocumentStore((s) => s.selectedIds);
  useEffect(() => {
    broadcastPresence({ selection: selectedForPresence });
  }, [selectedForPresence]);

  const [theme] = useState<"dark" | "light">(() =>
    (localStorage.getItem("glybette-theme") ?? "light") === "dark" ? "dark" : "light",
  );
  const [editing, setEditing] = useState<string | null>(null);
  const [presenting, setPresenting] = useState(false);
  const [menu, setMenu] = useState<{ x: number; y: number; elementId: string | null } | null>(null);
  const [exporting, setExporting] = useState(false);
  const [notesOpen, setNotesOpen] = useState(false);
  const [gridOpen, setGridOpen] = useState(false);
  const [timerOpen, setTimerOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [shareOpen, setShareOpen] = useState(false);
  const [exportPageIndex, setExportPageIndex] = useState<number | null>(null);
  const [exportElement, setExportElement] = useState<DocElement | null>(null);
  const [exportDialogOpen, setExportDialogOpen] = useState(false);
  const [versionsOpen, setVersionsOpen] = useState(false);
  const commentsPanelOpen = useCommentsStore((s) => s.panelOpen);
  const commentPlacing = useCommentsStore((s) => s.placing);
  const commentDraftPin = useCommentsStore((s) => s.draftPin);
  const [videoPageIndex, setVideoPageIndex] = useState<number | null>(null);
  const [videoProgress, setVideoProgress] = useState<string | null>(null);
  const exportStage = useRef<Konva.Stage | null>(null);
  const [exportOpts, setExportOpts] = useState<{ scale?: number; mimeType?: string; quality?: number; transparent?: boolean }>({});
  const exportElementStage = useRef<Konva.Stage | null>(null);
  const videoStage = useRef<Konva.Stage | null>(null);
  const elementResolve = useRef<((png: string | null) => void) | null>(null);
  const exportResolve = useRef<((png: string) => void) | null>(null);

  // ---- clipboard: serialized into localStorage so paste survives reloads ----
  const copySelection = () => {
    const state = useDocumentStore.getState();
    const page = state.doc?.pages.find((p) => p.id === state.activePageId);
    if (!page) return;
    const ids = new Set(state.selectedIds);
    const payload = page.elements.filter((el) => ids.has(el.id));
    if (payload.length) {
      try {
        localStorage.setItem("glybette-clipboard", JSON.stringify(payload));
      } catch {
        /* storage full — clipboard just stays stale */
      }
    }
  };

  const pasteClipboard = () => {
    const state = useDocumentStore.getState();
    const pageId = state.activePageId;
    if (!state.doc || !pageId) return;
    let elements: DocElement[] = [];
    try {
      elements = JSON.parse(localStorage.getItem("glybette-clipboard") ?? "[]") as DocElement[];
    } catch {
      return;
    }
    if (!Array.isArray(elements) || elements.length === 0) return;
    const groupMap = new Map<string, string>();
    const copies = elements.map((el) => {
      let groupId = el.groupId;
      if (groupId) {
        if (!groupMap.has(groupId)) groupMap.set(groupId, newId());
        groupId = groupMap.get(groupId);
      }
      return { ...el, id: newId(), x: el.x + 24, y: el.y + 24, groupId } as DocElement;
    });
    state.mutate((d) => {
      const page = d.pages.find((p) => p.id === pageId);
      if (!page) return d;
      return {
        ...d,
        pages: d.pages.map((p) =>
          p.id === pageId ? { ...p, elements: [...p.elements, ...copies] } : p,
        ),
      };
    });
    state.select(copies.map((c) => c.id));
  };

  // ---- autosave: debounce revisions, retry failures with backoff ----
  // a dropped save used to strand the document in "error" until the user
  // happened to type again — transient failures (expired access cookie at
  // minute 15, a restarted backend, a network blip) cost real work. saves
  // now retry three times before surfacing, and every persist reads live
  // state at execution time so retries always write the latest content.
  useEffect(() => {
    if (revision === 0) return;
    let cancelled = false;
    const timers: number[] = [];
    const attemptSave = (attempt: number) => {
      const state = useDocumentStore.getState();
      if (!state.doc) return;
      state.setSaveState("saving");
      persist(state.doc.title, serializeDocument(state.doc))
        .then(() => {
          if (!cancelled) useDocumentStore.getState().setSaveState("saved");
        })
        .catch(() => {
          if (cancelled) return;
          if (attempt < 3) {
            timers.push(window.setTimeout(() => attemptSave(attempt + 1), (attempt + 1) * 2000));
          } else {
            useDocumentStore.getState().setSaveState("error");
          }
        });
    };
    const debounce = window.setTimeout(() => attemptSave(0), 1200);
    return () => {
      cancelled = true;
      window.clearTimeout(debounce);
      timers.forEach((t) => window.clearTimeout(t));
    };
  }, [revision, persist]);

  // ---- periodic force-save: the safety net beneath the debounce ----
  // anything still dirty or errored after 30s saves regardless of whether
  // new revisions arrive — closing the tab no longer gambles on one request.
  useEffect(() => {
    const id = window.setInterval(() => {
      const state = useDocumentStore.getState();
      if (!state.doc) return;
      if (state.saveState !== "dirty" && state.saveState !== "error") return;
      state.setSaveState("saving");
      persist(state.doc.title, serializeDocument(state.doc))
        .then(() => useDocumentStore.getState().setSaveState("saved"))
        .catch(() => useDocumentStore.getState().setSaveState("error"));
    }, 30000);
    return () => window.clearInterval(id);
  }, [persist]);

  // flush on leave — and warn when closing would genuinely gamble with work.
  // best-effort persist still fires (it often lands), but a dirty or errored
  // document now raises the browser's leave confirmation instead of losing
  // edits silently, which is how "Saved" used to lie.
  useEffect(() => {
    const flush = (e: BeforeUnloadEvent) => {
      const state = useDocumentStore.getState();
      if (!state.doc) return;
      if (state.saveState === "dirty" || state.saveState === "error") {
        void persist(state.doc.title, serializeDocument(state.doc));
        e.preventDefault();
      }
    };
    window.addEventListener("beforeunload", flush);
    return () => window.removeEventListener("beforeunload", flush);
  }, [persist]);

  // ---- keyboard shortcuts ----
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      const state = useDocumentStore.getState();
      if (!state.doc || !state.activePageId) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) state.redo();
        else state.undo();
        return;
      }
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "y") {
        e.preventDefault();
        state.redo();
        return;
      }
      if (typing) return;

      const { selectedIds, activePageId } = state;
      const page = state.doc.pages.find((p) => p.id === activePageId);
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;

      // clipboard + selection-wide shortcuts
      if (mod && key === "a") {
        e.preventDefault();
        if (page) state.select(page.elements.filter((el) => !el.locked).map((el) => el.id));
        return;
      }
      if (mod && key === "c" && selectedIds.length) {
        copySelection();
        return;
      }
      if (mod && key === "x" && selectedIds.length) {
        copySelection();
        state.mutate((d) => removeElements(d, activePageId, selectedIds));
        state.select(null);
        return;
      }
      if (mod && key === "v") {
        e.preventDefault();
        pasteClipboard();
        return;
      }
      if (mod && key === "g" && selectedIds.length > 1 && !e.shiftKey) {
        e.preventDefault();
        state.mutate((d) => groupElements(d, activePageId, selectedIds));
        return;
      }
      if (mod && key === "g" && e.shiftKey) {
        e.preventDefault();
        state.mutate((d) => ungroupElements(d, activePageId, selectedIds));
        return;
      }

      // comment mode is global — it must work with or without a selection
      if ((key === "c") && !mod) {
        e.preventDefault();
        const cs = useCommentsStore.getState();
        cs.setPlacing(!cs.placing);
        cs.setPanelOpen(true);
        return;
      }
      if (e.key === "Escape" && useCommentsStore.getState().placing) {
        useCommentsStore.getState().setPlacing(false);
        return;
      }

      if (!selectedIds.length) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        state.mutate((d) => removeElements(d, activePageId, selectedIds));
        state.select(null);
      } else if (mod && key === "d") {
        e.preventDefault();
        const { doc: next, copies } = duplicateElements(state.doc, activePageId, selectedIds);
        if (copies.length) {
          state.mutate(() => next);
          state.select(copies.map((c) => c.id));
        }
      } else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        state.mutate((d) => {
          let next = d;
          for (const id of selectedIds) {
            const el = findElement(next, activePageId, id);
            if (el) {
              next = updateElement(next, activePageId, id, { x: el.x + dx, y: el.y + dy });
            }
          }
          return next;
        });
      } else if (e.key === "Escape") {
        state.select(null);
      }
    };
    const onHelpKey = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement;
      const typing =
        target.tagName === "INPUT" ||
        target.tagName === "TEXTAREA" ||
        target.isContentEditable;
      if (!typing && e.key === "?") setShortcutsOpen((v) => !v);
    };
    document.addEventListener("keydown", onKey);
    document.addEventListener("keydown", onHelpKey);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("keydown", onHelpKey);
    };
  }, []);

  // comments load once the document identity is known
  useEffect(() => {
    if (!doc || !currentDocumentId) return;
    void useCommentsStore.getState().load(commentsApi, currentDocumentId);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [doc?.id, currentDocumentId]);

  // ---- export rasterizer: hidden PagePreview, stage.toDataURL at full res ----
  const capturePage = useCallback(
    (index: number, opts?: { scale?: number; mimeType?: string; quality?: number; transparent?: boolean }) =>
      new Promise<string>((resolve) => {
        exportResolve.current = resolve;
        setExportOpts(opts ?? {});
        setExportPageIndex(index);
      }),
    [],
  );

  // capture one element alone on transparency — pptx flattening of composites
  const captureElement = useCallback(
    (_page: unknown, element: DocElement) =>
      new Promise<string | null>((resolve) => {
        elementResolve.current = resolve;
        setExportElement(element);
      }),
    [],
  );

  // once the hidden preview mounts/updates, rasterize it
  useEffect(() => {
    if (exportPageIndex === null || !exportResolve.current) return;
    const timer = window.setTimeout(() => {
      const stage = exportStage.current;
      const resolve = exportResolve.current;
      if (!stage || !resolve || !doc) return;
      const opts = exportOpts;
      const scale = opts.scale ?? 1;
      const pixelRatio = (doc.width / 480) * scale;
      resolve(stage.toDataURL({
        pixelRatio,
        mimeType: opts.mimeType ?? "image/png",
        ...(opts.quality !== undefined ? { quality: opts.quality } : {}),
      }));
      exportResolve.current = null;
      setExportPageIndex(null);
    }, 350); // images are cache-warm; this covers the first decode pass
    return () => window.clearTimeout(timer);
  }, [exportPageIndex, doc, exportOpts]);

  // single-element capture for pptx flattening
  useEffect(() => {
    if (!exportElement || !elementResolve.current) return;
    const timer = window.setTimeout(() => {
      const stage = exportElementStage.current;
      const resolve = elementResolve.current;
      if (!stage || !resolve) return;
      try {
        resolve(stage.toDataURL({ pixelRatio: 2, mimeType: "image/png" }));
      } catch {
        resolve(null);
      }
      elementResolve.current = null;
      setExportElement(null);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [exportElement]);

  const download = (href: string, name: string) => {
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    a.click();
  };

  const slug = (doc?.title ?? "presentation").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "presentation";

  const pageIndexes = (which: "current" | "all") => {
    if (!doc) return [];
    if (which === "all") return doc.pages.map((_, i) => i);
    const current = doc.pages.findIndex((p) => p.id === useDocumentStore.getState().activePageId);
    return [Math.max(0, current)];
  };

  const runExport = async (opts: ExportOptions) => {
    if (!doc || exporting) return;
    setExporting(true);
    setExportDialogOpen(false);
    try {
      const indexes = pageIndexes(opts.pages);
      switch (opts.format) {
        case "png":
        case "jpg": {
          const mime = opts.format === "jpg" ? "image/jpeg" : "image/png";
          for (const i of indexes) {
            const data = await capturePage(i, {
              scale: opts.scale, mimeType: mime, quality: opts.quality,
              transparent: opts.format === "png" && opts.transparent,
            });
            download(data, `${slug}-slide-${i + 1}.${opts.format}`);
          }
          break;
        }
        case "pdf": {
          const { jsPDF } = await import("jspdf");
          const pdf = new jsPDF({
            orientation: "landscape", unit: "px",
            format: [doc.width, doc.height], hotfixes: ["px_scaling"],
          });
          for (let n = 0; n < indexes.length; n++) {
            const png = await capturePage(indexes[n]!);
            if (n > 0) pdf.addPage([doc.width, doc.height], "landscape");
            pdf.addImage(png, "PNG", 0, 0, doc.width, doc.height);
          }
          pdf.save(`${slug}.pdf`);
          break;
        }
        case "pptx": {
          await exportPptx(doc, indexes, captureElement);
          break;
        }
        case "svg": {
          const page = doc.pages[indexes[0] ?? 0];
          if (page) {
            const { svg } = pageToSvg(page, doc.width, doc.height);
            const blob = new Blob([svg], { type: "image/svg+xml" });
            const url = URL.createObjectURL(blob);
            download(url, `${slug}-slide-${(indexes[0] ?? 0) + 1}.svg`);
            window.setTimeout(() => URL.revokeObjectURL(url), 4000);
          }
          break;
        }
        case "video": {
          setVideoProgress("Preparing…");
          setVideoPageIndex(0);
          // the stage canvas exists after the recorder view mounts
          await new Promise((r) => window.setTimeout(r, 700));
          const canvas = videoStage.current?.container().querySelector("canvas");
          if (canvas) {
            const blob = await recordVideo({
              doc,
              canvas,
              setPageIndex: (i) => {
                setVideoPageIndex(i);
                setVideoProgress(`Recording page ${i + 1} of ${doc.pages.length}…`);
              },
            });
            if (blob) {
              const url = URL.createObjectURL(blob);
              download(url, `${slug}.webm`);
              window.setTimeout(() => URL.revokeObjectURL(url), 8000);
            }
          }
          setVideoProgress(null);
          setVideoPageIndex(null);
          break;
        }
      }
    } finally {
      setExporting(false);
    }
  };

  const printDeck = async () => {
    if (!doc || exporting) return;
    setExporting(true);
    try {
      const images: string[] = [];
      for (let i = 0; i < doc.pages.length; i++) {
        images.push(await capturePage(i));
      }
      const sheet = document.createElement("div");
      sheet.className = "ed-printsheet";
      for (const src of images) {
        const img = document.createElement("img");
        img.src = src;
        sheet.appendChild(img);
      }
      document.body.appendChild(sheet);
      const cleanup = () => {
        sheet.remove();
        window.removeEventListener("afterprint", cleanup);
      };
      window.addEventListener("afterprint", cleanup);
      window.print();
      // afterprint doesn't fire everywhere — backstop
      window.setTimeout(cleanup, 60_000);
    } finally {
      setExporting(false);
    }
  };

  const menuActions = (elementId: string | null): ContextMenuAction[] => {
    const state = useDocumentStore.getState();
    const pageId = state.activePageId;
    if (!pageId || !doc) return [];
    const ids = state.selectedIds;
    const page = doc.pages.find((p) => p.id === pageId);
    const acts: ContextMenuAction[] = [];
    if (elementId && ids.length) {
      acts.push(
        { id: "copy", label: "Copy", shortcut: "Ctrl+C", run: () => { copySelection(); } },
        { id: "cut", label: "Cut", shortcut: "Ctrl+X", run: () => {
          copySelection();
          state.mutate((d) => removeElements(d, pageId, ids));
          state.select(null);
        } },
        { id: "duplicate", label: "Duplicate", shortcut: "Ctrl+D", run: () => {
          const { doc: next, copies } = duplicateElements(doc, pageId, ids);
          if (copies.length) {
            state.mutate(() => next);
            state.select(copies.map((c) => c.id));
          }
        } },
        { id: "sep1", label: "", separator: true, run: () => undefined },
        { id: "front", label: "Bring to front", run: () => state.mutate((d) => reorderElementTo(d, pageId, ids[ids.length - 1]!, "front")) },
        { id: "forward", label: "Bring forward", run: () => state.mutate((d) => reorderElement(d, pageId, ids[ids.length - 1]!, 1)) },
        { id: "backward", label: "Send backward", run: () => state.mutate((d) => reorderElement(d, pageId, ids[ids.length - 1]!, -1)) },
        { id: "back", label: "Send to back", run: () => state.mutate((d) => reorderElementTo(d, pageId, ids[ids.length - 1]!, "back")) },
      );
      if (ids.length > 1) {
        acts.push({ id: "group", label: "Group", shortcut: "Ctrl+G", run: () => state.mutate((d) => groupElements(d, pageId, ids)) });
      }
      if (page && expandToGroups(page, ids).length !== ids.length || (page?.elements.some((el) => ids.includes(el.id) && el.groupId))) {
        acts.push({ id: "ungroup", label: "Ungroup", shortcut: "Ctrl+Shift+G", run: () => state.mutate((d) => ungroupElements(d, pageId, ids)) });
      }
      acts.push(
        { id: "sep2", label: "", separator: true, run: () => undefined },
        { id: "delete", label: "Delete", shortcut: "Del", danger: true, run: () => {
          state.mutate((d) => removeElements(d, pageId, ids));
          state.select(null);
        } },
      );
    } else {
      acts.push({ id: "paste", label: "Paste", shortcut: "Ctrl+V", run: () => pasteClipboard() });
      if (page && page.elements.length) {
        acts.push({ id: "selectall", label: "Select all", shortcut: "Ctrl+A", run: () => state.select(page.elements.filter((el) => !el.locked).map((el) => el.id)) });
      }
    }
    return acts;
  };

  const presentIndex = doc
    ? Math.max(0, doc.pages.findIndex((p) => p.id === useDocumentStore.getState().activePageId))
    : 0;

  if (!doc) return null;

  const cropElement = cropElementId
    ? doc.pages
        .find((p) => p.id === useDocumentStore.getState().activePageId)
        ?.elements.find((el) => el.id === cropElementId)
    : undefined;

  const editingElement = editing
    ? doc.pages
        .find((p) => p.id === useDocumentStore.getState().activePageId)
        ?.elements.find((el) => el.id === editing)
    : undefined;

  return (
    <div className="ed-root" data-theme={theme}>
      <Topbar
        onExit={onExit}
        onPresent={() => setPresenting(true)}
        onPresentFullscreen={() => {
          setPresenting(true);
          void document.documentElement.requestFullscreen?.().catch(() => undefined);
        }}
        onOpenExport={() => setExportDialogOpen(true)}
        onShowVersions={() => setVersionsOpen(true)}
        onMilestone={() => {
          if (currentDocumentId) {
            void versionsApi.milestone(currentDocumentId, "").then(() => setVersionsOpen(true));
          }
        }}
        onToggleComments={() => {
          const cs = useCommentsStore.getState();
          cs.setPanelOpen(!cs.panelOpen);
        }}
        onShare={() => setShareOpen(true)}
        onDelete={onDelete}
        onDuplicate={onDuplicate}
        onShowShortcuts={() => setShortcutsOpen(true)}
      />
      {collabRole === "viewer" && (
        <div className="ed-viewer-banner">View only — you can watch live edits but can\'t change this design</div>
      )}
      {collabPeers.length > 0 && (
        <div className="ed-peers" aria-label="People editing">
          {collabPeers.slice(0, 5).map((p) =>
            p.avatarUrl ? (
              <img key={p.id} className="ed-peer-avatar ed-peer-avatar-img" src={p.avatarUrl} alt={p.name} title={p.name} referrerPolicy="no-referrer" />
            ) : (
              <span key={p.id} className="ed-peer-avatar" style={{ background: p.color }} title={p.name}>
                {p.name.slice(0, 1).toUpperCase()}
              </span>
            ),
          )}
          {collabPeers.length > 5 && <span className="ed-peer-more">+{collabPeers.length - 5}</span>}
        </div>
      )}
      <div className="ed-main">
        <Sidebar uploadsApi={uploadsApi} brandApi={brandApi} projectsApi={projectsApi} currentDocumentId={currentDocumentId} />
        <div className="ed-stage-area">
          <SlideCanvas
            onEditText={(el) => setEditing(el.id)}
            onContextMenu={(x, y, elementId) => setMenu({ x, y, elementId })}
            editingTextId={editing}
          />
          <PresenceOverlayHost />
          <FloatingToolbar />
          <BackgroundChip />
          {editingElement && editingElement.type === "text" && (
            <TextEditorOverlay
              element={editingElement}
              onCommit={(content) => {
                const pageId = useDocumentStore.getState().activePageId;
                if (pageId) {
                  useDocumentStore.getState().mutate((d) =>
                    updateElement(d, pageId, editingElement.id, { content }),
                  );
                }
                setEditing(null);
              }}
              onCancel={() => setEditing(null)}
            />
          )}
          {notesOpen && <NotesPanel />}
        </div>
      </div>
      <Filmstrip />
      <BottomBar
        notesOpen={notesOpen}
        onToggleNotes={() => setNotesOpen((v) => !v)}
        gridOpen={gridOpen}
        onToggleGrid={() => setGridOpen((v) => !v)}
        timerOpen={timerOpen}
        onToggleTimer={() => setTimerOpen((v) => !v)}
        onShowShortcuts={() => setShortcutsOpen(true)}
      />
      {menu && doc && (
        <ContextMenu
          x={menu.x}
          y={menu.y}
          actions={menuActions(menu.elementId)}
          onClose={() => setMenu(null)}
        />
      )}
      {presenting && <PresentMode startIndex={presentIndex} onExit={() => setPresenting(false)} />}
      {exportPageIndex !== null && (
        <div className="ed-export-hidden" aria-hidden="true">
          <PagePreview
            page={doc.pages[exportPageIndex]!}
            width={480}
            docWidth={doc.width}
            docHeight={doc.height}
            transparent={exportOpts.transparent ?? false}
            stageRef={(stage) => {
              exportStage.current = stage;
            }}
          />
        </div>
      )}
      {exporting && <div className="ed-exporting">Preparing export…</div>}
      {gridOpen && <GridView onClose={() => setGridOpen(false)} />}
      {timerOpen && <TimerWidget onClose={() => setTimerOpen(false)} />}
      {shortcutsOpen && <ShortcutsHelp onClose={() => setShortcutsOpen(false)} />}
      {cropElement && cropElement.type === "image" && (
        <CropDialog
          element={cropElement}
          onApply={(crop) => {
            const pageId = useDocumentStore.getState().activePageId;
            if (pageId) {
              useDocumentStore.getState().mutate((d) =>
                updateElement(d, pageId, cropElement.id, { crop }),
              );
            }
            useDocumentStore.getState().setCropElementId(null);
          }}
          onClose={() => useDocumentStore.getState().setCropElementId(null)}
        />
      )}
      {exportElement && doc && (
        <div className="ed-export-hidden" aria-hidden="true">
          <PagePreview
            page={{
              id: "capture", background: "transparent",
              elements: [{ ...exportElement, x: 0, y: 0, rotation: 0 } as DocElement],
            }}
            width={Math.max(1, Math.round(exportElement.width / 2))}
            docWidth={exportElement.width}
            docHeight={exportElement.height}
            transparent
            stageRef={(stage) => {
              exportElementStage.current = stage;
            }}
          />
        </div>
      )}
      {videoPageIndex !== null && doc && (
        <div className="ed-export-video" aria-hidden="true" style={{ height: Math.round(384 * (doc.height / doc.width)) }}>
          <div style={{ transform: `scale(${384 / 1280})`, transformOrigin: "top left", width: 1280 }}>
            <VideoCapture
              pageIndex={videoPageIndex}
              page={doc.pages[videoPageIndex] ?? doc.pages[0]!}
              width={1280}
              docWidth={doc.width}
              docHeight={doc.height}
              stageRef={(stage) => {
                videoStage.current = stage;
              }}
            />
          </div>
        </div>
      )}
      {videoProgress && <div className="ed-exporting">{videoProgress}</div>}
      {exportDialogOpen && doc && (
        <ExportDialog
          pageCount={doc.pages.length}
          onExport={(opts) => void runExport(opts)}
          onPrint={() => void printDeck()}
          onClose={() => setExportDialogOpen(false)}
        />
      )}
      {doc && currentDocumentId && (
        <CommentsOverlay api={commentsApi} documentId={currentDocumentId} />
      )}
      {commentPlacing && !commentDraftPin && (
        <div
          className="ed-comment-dropzone"
          role="presentation"
          aria-label="Click to place comment"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const cam = useCameraStore.getState().camera;
            const sx = e.clientX - rect.left;
            const sy = e.clientY - rect.top;
            const x = (sx - cam.viewportWidth / 2) / cam.zoom + cam.centerX;
            const y = (sy - cam.viewportHeight / 2) / cam.zoom + cam.centerY;
            useCommentsStore.getState().setDraftPin({ x, y });
          }}
        />
      )}
      {commentsPanelOpen && currentDocumentId && (
        <CommentsPanel
          api={commentsApi}
          documentId={currentDocumentId}
          onClose={() => useCommentsStore.getState().setPanelOpen(false)}
        />
      )}
      {versionsOpen && currentDocumentId && doc && (
        <VersionHistoryPanel
          api={versionsApi}
          documentId={currentDocumentId}
          onClose={() => setVersionsOpen(false)}
          onRestored={(data) => {
            const current = useDocumentStore.getState().doc;
            if (!current) return;
            const restored = parsePayload(current.id, current.title, data);
            useDocumentStore.getState().load(restored);
            setVersionsOpen(false);
          }}
        />
      )}
      <AssistantPanel />
      {shareOpen && (
        <ShareDialog
          shareToken={initialShareToken}
          onToggle={onToggleShare}
          onClose={() => setShareOpen(false)}
          collabApi={collabShareApi}
        />
      )}
    </div>
  );
}

/** Inline text editing — an HTML textarea floating exactly over the Konva text. */
function TextEditorOverlay({
  element,
  onCommit,
  onCancel,
}: {
  element: TextElement;
  onCommit: (content: string) => void;
  onCancel: () => void;
}) {
  const camera = useCameraStore((s) => s.camera);
  const [value, setValue] = useState(element.content);
  const ref = useRef<HTMLTextAreaElement>(null);

  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    el.focus();
    el.select();
  }, []);

  // the textarea's own padding (2px 4px) and border (1.5px) push its text
  // right and down — shifting the box by the same amount lands the glyphs
  // exactly where the canvas drew them, so editing feels inplace, not overlaid
  const insetX = 4 + 1.5;
  const insetY = 2 + 1.5;
  const x = (element.x - camera.centerX) * camera.zoom + camera.viewportWidth / 2 - insetX;
  const y = (element.y - camera.centerY) * camera.zoom + camera.viewportHeight / 2 - insetY;

  const decorations = [
    element.underline ? "underline" : "",
    element.strikethrough ? "line-through" : "",
  ].filter(Boolean).join(" ");

  return (
    <textarea
      ref={ref}
      className="ed-texteditor"
      style={{
        left: x,
        top: y,
        width: element.width * camera.zoom + 24,
        minHeight: element.height * camera.zoom + 16,
        fontSize: element.fontSize * camera.zoom,
        fontFamily: element.fontFamily,
        fontWeight: element.fontWeight,
        fontStyle: element.italic ? "italic" : undefined,
        letterSpacing: (element.letterSpacing ?? 0) * camera.zoom,
        textDecoration: decorations || undefined,
        color: element.color,
        textAlign: element.align,
        lineHeight: element.lineHeight,
        transform: element.rotation ? `rotate(${element.rotation}deg)` : undefined,
        transformOrigin: `${insetX}px ${insetY}px`,
      }}
      value={value}
      onChange={(e) => setValue(e.target.value)}
      onBlur={() => onCommit(value)}
      onKeyDown={(e) => {
        e.stopPropagation();
        if (e.key === "Escape") onCancel();
        if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) onCommit(value);
      }}
    />
  );
}


/** Measures the stage container so presence cursors align with the artboard. */
function PresenceOverlayHost() {
  const ref = useRef<HTMLDivElement | null>(null);
  const [box, setBox] = useState({ left: 0, top: 0, width: 0, height: 0 });
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const measure = () => {
      const rect = el.getBoundingClientRect();
      setBox({ left: rect.left, top: rect.top, width: rect.width, height: rect.height });
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  return (
    <div ref={ref} className="ed-presence-host">
      {box.width > 0 && <PresenceOverlay stageBox={box} />}
    </div>
  );
}
