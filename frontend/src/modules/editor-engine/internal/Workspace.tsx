import { useCallback, useEffect, useRef, useState } from "react";
import type Konva from "konva";
import {
  duplicateElement,
  findElement,
  removeElement,
  serializeDocument,
  updateElement,
} from "@core/document";
import type { TextElement } from "@core/document";
import { useCameraStore } from "./cameraStore";
import { useDocumentStore } from "./documentStore";
import { SlideCanvas } from "./SlideCanvas";
import { Topbar } from "./Topbar";
import { Sidebar } from "./Sidebar";
import { Filmstrip } from "./Filmstrip";
import { FloatingToolbar } from "./FloatingToolbar";
import { PresentMode } from "./PresentMode";
import { PagePreview } from "./PagePreview";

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
}: {
  persist: (title: string, data: string) => Promise<void>;
  onExit: () => void;
}) {
  const doc = useDocumentStore((s) => s.doc);
  const revision = useDocumentStore((s) => s.revision);
  const [editing, setEditing] = useState<string | null>(null);
  const [presenting, setPresenting] = useState(false);
  const [exporting, setExporting] = useState(false);
  const [exportPageIndex, setExportPageIndex] = useState<number | null>(null);
  const exportStage = useRef<Konva.Stage | null>(null);
  const exportResolve = useRef<((png: string) => void) | null>(null);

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

      const { selectedId, activePageId } = state;
      if (!selectedId) return;

      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        state.mutate((d) => removeElement(d, activePageId, selectedId));
        state.select(null);
      } else if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "d") {
        e.preventDefault();
        const { doc: next, element } = duplicateElement(state.doc, activePageId, selectedId);
        if (element) {
          state.mutate(() => next);
          state.select(element.id);
        }
      } else if (e.key.startsWith("Arrow")) {
        e.preventDefault();
        const step = e.shiftKey ? 10 : 1;
        const dx = e.key === "ArrowLeft" ? -step : e.key === "ArrowRight" ? step : 0;
        const dy = e.key === "ArrowUp" ? -step : e.key === "ArrowDown" ? step : 0;
        const el = findElement(state.doc, activePageId, selectedId);
        if (el) {
          state.mutate((d) =>
            updateElement(d, activePageId, selectedId, { x: el.x + dx, y: el.y + dy }),
          );
        }
      } else if (e.key === "Escape") {
        state.select(null);
      }
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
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

  const presentIndex = doc
    ? Math.max(0, doc.pages.findIndex((p) => p.id === useDocumentStore.getState().activePageId))
    : 0;

  if (!doc) return null;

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
        onExportPng={() => void exportPng()}
        onExportPdf={() => void exportPdf()}
      />
      <div className="ed-main">
        <Sidebar />
        <div className="ed-stage-area">
          <SlideCanvas onEditText={(el) => setEditing(el.id)} />
          <FloatingToolbar />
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
        </div>
      </div>
      <Filmstrip />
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
