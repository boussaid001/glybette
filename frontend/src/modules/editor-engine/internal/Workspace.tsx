import { useCallback, useEffect, useRef, useState } from "react";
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
import { useFontLoader } from "./useFontLoader";
import { BackgroundChip } from "./BackgroundChip";
import { CropDialog } from "./CropDialog";
import type { UploadsApi } from "./UploadsPanel";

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
}: {
  persist: (title: string, data: string) => Promise<void>;
  onExit: () => void;
  /** Toggles the public link; resolves to the token ("" when disabled). */
  onToggleShare: (enable: boolean) => Promise<string>;
  onDelete: () => void;
  onDuplicate: () => void;
  initialShareToken?: string | null;
  uploadsApi: UploadsApi;
}) {
  const doc = useDocumentStore((s) => s.doc);
  const revision = useDocumentStore((s) => s.revision);
  const cropElementId = useDocumentStore((s) => s.cropElementId);
  useFontLoader();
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
  const exportStage = useRef<Konva.Stage | null>(null);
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

  // ---- autosave: debounce revisions, save serialized payload ----
  useEffect(() => {
    if (revision === 0) return;
    const timer = window.setTimeout(async () => {
      const state = useDocumentStore.getState();
      if (!state.doc) return;
      state.setSaveState("saving");
      try {
        await persist(state.doc.title, serializeDocument(state.doc));
        useDocumentStore.getState().setSaveState("saved");
      } catch {
        useDocumentStore.getState().setSaveState("error");
      }
    }, 1200);
    return () => window.clearTimeout(timer);
  }, [revision, persist]);

  // flush on leave — best effort, the debounce usually beats it
  useEffect(() => {
    const flush = () => {
      const state = useDocumentStore.getState();
      if (state.doc && state.saveState === "dirty") {
        void persist(state.doc.title, serializeDocument(state.doc));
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

  // ---- export rasterizer: hidden PagePreview, stage.toDataURL at full res ----
  const capturePage = useCallback(
    (index: number) =>
      new Promise<string>((resolve) => {
        exportResolve.current = resolve;
        setExportPageIndex(index);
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
      const thumbWidth = 480;
      const pixelRatio = doc.width / thumbWidth;
      resolve(stage.toDataURL({ pixelRatio, mimeType: "image/png" }));
      exportResolve.current = null;
      setExportPageIndex(null);
    }, 350); // images are cache-warm; this covers the first decode pass
    return () => window.clearTimeout(timer);
  }, [exportPageIndex, doc]);

  const download = (href: string, name: string) => {
    const a = document.createElement("a");
    a.href = href;
    a.download = name;
    a.click();
  };

  const slug = (doc?.title ?? "presentation").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "") || "presentation";

  const exportPng = async () => {
    if (!doc || exporting) return;
    setExporting(true);
    try {
      const index = doc.pages.findIndex((p) => p.id === useDocumentStore.getState().activePageId);
      const png = await capturePage(Math.max(0, index));
      download(png, `${slug}-slide-${Math.max(0, index) + 1}.png`);
    } finally {
      setExporting(false);
    }
  };

  const exportPdf = async () => {
    if (!doc || exporting) return;
    setExporting(true);
    try {
      const { jsPDF } = await import("jspdf");
      const pdf = new jsPDF({
        orientation: "landscape",
        unit: "px",
        format: [doc.width, doc.height],
        hotfixes: ["px_scaling"],
      });
      for (let i = 0; i < doc.pages.length; i++) {
        const png = await capturePage(i);
        if (i > 0) pdf.addPage([doc.width, doc.height], "landscape");
        pdf.addImage(png, "PNG", 0, 0, doc.width, doc.height);
      }
      pdf.save(`${slug}.pdf`);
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
    <div className="ed-root">
      <Topbar
        onExit={onExit}
        onPresent={() => setPresenting(true)}
        onPresentFullscreen={() => {
          setPresenting(true);
          void document.documentElement.requestFullscreen?.().catch(() => undefined);
        }}
        onExportPng={() => void exportPng()}
        onExportPdf={() => void exportPdf()}
        onShare={() => setShareOpen(true)}
        onDelete={onDelete}
        onDuplicate={onDuplicate}
        onShowShortcuts={() => setShortcutsOpen(true)}
      />
      <div className="ed-main">
        <Sidebar uploadsApi={uploadsApi} />
        <div className="ed-stage-area">
          <SlideCanvas
            onEditText={(el) => setEditing(el.id)}
            onContextMenu={(x, y, elementId) => setMenu({ x, y, elementId })}
          />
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
      {shareOpen && (
        <ShareDialog
          shareToken={initialShareToken}
          onToggle={onToggleShare}
          onClose={() => setShareOpen(false)}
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

  const x = (element.x - camera.centerX) * camera.zoom + camera.viewportWidth / 2;
  const y = (element.y - camera.centerY) * camera.zoom + camera.viewportHeight / 2;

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
        color: element.color,
        textAlign: element.align,
        lineHeight: element.lineHeight,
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
