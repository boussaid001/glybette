import { useEffect, useRef, useState } from "react";
import { addElement, addPage, newId } from "@core/document";
import type { ShapeKind, TextElement } from "@core/document";
import { useDocumentStore } from "./documentStore";
import { UploadsPanel } from "./UploadsPanel";
import { ElementsExtras } from "./ElementsPanelContent";
import { AssetsPanel } from "./AssetsPanel";
import { TemplatesPanel } from "./TemplatesPanel";
import type { UploadsApi } from "./UploadsPanel";
import { BrandPanel } from "./BrandPanel";
import { ProjectsPanel } from "./ProjectsPanel";
import type { ProjectsApi } from "./ProjectsPanel";
import type { ComponentProps } from "react";

type Tab = "templates" | "elements" | "text" | "uploads" | "brand" | "projects";

const TABS: { id: Tab; label: string; icon: string }[] = [
  { id: "templates", label: "Design", icon: "M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z" },
  { id: "elements", label: "Elements", icon: "M12 3l3.5 6h-7zM7 15a3.5 3.5 0 1 0 0-.01M14 12h6v6h-6z" },
  { id: "text", label: "Text", icon: "M5 5h14v3H5zM10.5 5h3v14h-3z" },
  { id: "uploads", label: "Uploads", icon: "M12 16V7m0 0-3.5 3.5M12 7l3.5 3.5M5 19h14" },
  { id: "brand", label: "Brand", icon: "M12 3a9 9 0 1 0 0 18c1.5 0 2-1 1-2.5S12 16 13.5 16H17a4 4 0 0 0 4-4c0-5-4-9-9-9Z" },
  { id: "projects", label: "Projects", icon: "M3 5a2 2 0 0 1 2-2h4l2 2h6a2 2 0 0 1 2 2v8a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2Z" },
];

const SHAPE_PRESETS: { kind: ShapeKind; label: string; fill: string; cornerRadius?: number }[] = [
  { kind: "rect", label: "Square", fill: "#a3c400" },
  { kind: "rect", label: "Rounded", fill: "#8b5cf6", cornerRadius: 24 },
  { kind: "ellipse", label: "Circle", fill: "#6ec5ff" },
  { kind: "triangle", label: "Triangle", fill: "#ffb36b" },
  { kind: "line", label: "Line", fill: "#17171c" },
  { kind: "rect", label: "Soft", fill: "#f6c6d9", cornerRadius: 12 },
  { kind: "ellipse", label: "Dot", fill: "#ff6b57" },
  { kind: "rect", label: "Ink block", fill: "#17171c" },
];

const TEXT_PRESETS = [
  { label: "Add a heading", content: "Add a heading", fontSize: 96, fontWeight: 700, fontFamily: "Space Grotesk", height: 130 },
  { label: "Add a subheading", content: "Add a subheading", fontSize: 48, fontWeight: 600, fontFamily: "Space Grotesk", height: 70 },
  { label: "Add body text", content: "Add body text — click and type to replace this placeholder.", fontSize: 30, fontWeight: 400, fontFamily: "Inter", height: 110 },
];

function insertShape(kind: ShapeKind, fill: string, cornerRadius = 0) {
  const { doc, activePageId, mutate, select } = useDocumentStore.getState();
  const pageId = activePageId ?? doc?.pages[0]?.id;
  if (!doc || !pageId) return;
  const isLine = kind === "line";
  const width = isLine ? 480 : kind === "ellipse" ? 320 : 360;
  const height = isLine ? 6 : kind === "ellipse" ? 320 : 360;
  const el = {
    id: newId(), type: "shape" as const, shapeKind: kind,
    x: (doc.width - width) / 2, y: (doc.height - height) / 2,
    width, height, rotation: 0, opacity: 1,
    fill, stroke: "transparent", strokeWidth: isLine ? 6 : 0, cornerRadius,
  };
  mutate((d) => addElement(d, pageId, el));
  select(el.id);
}


const PREMIUM_SHAPES: {
  kind: ShapeKind; label: string; fill: string;
  width: number; height: number; preview: string; viewBox?: string;
}[] = [
  { kind: "star", label: "Star", fill: "#ffd15c", width: 340, height: 340,
    preview: "M22 6l4.6 9.9 10.4 1.2-7.7 7 2.1 10.3L22 29.4l-9.4 5-2.1-10.3-7.7-7 10.4-1.2z" },
  { kind: "burst", label: "Burst", fill: "#ff5c8a", width: 360, height: 360,
    preview: "M22 4l2.5 5.2 5.4-1.8.8 5.7 5.7.8-1.8 5.4L39 22l-4.4 2.7 1.8 5.4-5.7.8-.8 5.7-5.4-1.8L22 40l-2.5-5.2-5.4 1.8-.8-5.7-5.7-.8 1.8-5.4L5 22l4.4-2.7-1.8-5.4 5.7-.8.8-5.7 5.4 1.8z" },
  { kind: "heart", label: "Heart", fill: "#ff6b7a", width: 320, height: 300,
    preview: "M22 38C8 28 4 19 8.5 12.5 13 6 20 8 22 14c2-6 9-8 13.5-1.5C40 19 36 28 22 38z" },
  { kind: "hexagon", label: "Hexagon", fill: "#7bc950", width: 360, height: 320,
    preview: "M13 6h18l9 16-9 16H13L4 22z" },
  { kind: "diamond", label: "Diamond", fill: "#6ec5ff", width: 320, height: 320,
    preview: "M22 4l18 18-18 18L4 22z" },
  { kind: "pentagon", label: "Pentagon", fill: "#b58cff", width: 340, height: 330,
    preview: "M22 5l17 12.4L32.5 35h-21L5 17.4z" },
  { kind: "speech", label: "Speech", fill: "#6ec5ff", width: 420, height: 320,
    preview: "M7 5h30a4 4 0 0 1 4 4v16a4 4 0 0 1-4 4H20l-7 8 1.5-8H7a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z" },
  { kind: "chevron", label: "Chevron", fill: "#a3c400", width: 400, height: 280,
    preview: "M8 6h22l10 16-10 16H8l10-16z" },
  { kind: "arrowblock", label: "Arrow", fill: "#8b5cf6", width: 460, height: 240,
    preview: "M3 15h20V7l15 15-15 15v-8H3z" },
  { kind: "lightning", label: "Bolt", fill: "#ffd735", width: 260, height: 380,
    preview: "M26 3L10 25h9l-4 16 16-22h-9z" },
  { kind: "cross", label: "Plus", fill: "#ff6b57", width: 320, height: 320,
    preview: "M15 4h14v11h11v14H29v11H15V29H4V15h11z" },
  { kind: "ring", label: "Ring", fill: "#5e8cff", width: 320, height: 320,
    preview: "M22 5a17 17 0 1 0 0 34 17 17 0 0 0 0-34zm0 10a7 7 0 1 1 0 14 7 7 0 0 1 0-14z" },
  { kind: "halfcircle", label: "Half pie", fill: "#ffb36b", width: 360, height: 200,
    preview: "M4 37a18 18 0 0 1 36 0z" },
  { kind: "blob", label: "Blob", fill: "#f6c6d9", width: 380, height: 360,
    preview: "M22 4c10-1 18 6 17 15s-6 18-16 17S5 29 6 20 12 5 22 4z" },
  { kind: "parallelogram", label: "Slant", fill: "#0fb5a8", width: 420, height: 280,
    preview: "M12 6h28L30 38H2z" },
];

function insertPremium(preset: (typeof PREMIUM_SHAPES)[number]) {
  const { doc, activePageId, mutate, select } = useDocumentStore.getState();
  const pageId = activePageId ?? doc?.pages[0]?.id;
  if (!doc || !pageId) return;
  const { width, height } = preset;
  const el = {
    id: newId(), type: "shape" as const, shapeKind: preset.kind,
    x: (doc.width - width) / 2, y: (doc.height - height) / 2,
    width, height, rotation: 0, opacity: 1,
    fill: preset.fill, stroke: "transparent", strokeWidth: 0, cornerRadius: 0,
  };
  mutate((d) => addElement(d, pageId, el));
  select(el.id);
}

function insertText(preset: (typeof TEXT_PRESETS)[number]) {
  const { doc, activePageId, mutate, select } = useDocumentStore.getState();
  const pageId = activePageId ?? doc?.pages[0]?.id;
  if (!doc || !pageId) return;
  const width = 900;
  const el: TextElement = {
    id: newId(), type: "text",
    x: (doc.width - width) / 2, y: doc.height / 2 - preset.height / 2,
    width, height: preset.height, rotation: 0, opacity: 1,
    content: preset.content, fontFamily: preset.fontFamily,
    fontSize: preset.fontSize, fontWeight: preset.fontWeight,
    color: "#17171c", align: "center", lineHeight: 1.15,
  };
  mutate((d) => addElement(d, pageId, el));
  select(el.id);
}


function ElementsPanel() {
  return (
    <div className="ed-panel-list">
      <AssetsPanel />
      <div className="ed-panel-section">Shapes</div>
      <div className="ed-shapes-grid">
        {SHAPE_PRESETS.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="ed-shape-btn"
            onClick={() => insertShape(preset.kind, preset.fill, preset.cornerRadius ?? 0)}
            title={preset.label}
          >
            <svg viewBox="0 0 44 44" width="34" height="34" aria-hidden="true">
              {preset.kind === "rect" && (
                <rect x="6" y="6" width="32" height="32" rx={preset.cornerRadius ? 9 : 1.5} fill={preset.fill} />
              )}
              {preset.kind === "ellipse" && <circle cx="22" cy="22" r="16" fill={preset.fill} />}
              {preset.kind === "triangle" && <path d="M22 7 38 36H6Z" fill={preset.fill} />}
              {preset.kind === "line" && <path d="M6 22h32" stroke={preset.fill} strokeWidth="5" strokeLinecap="round" />}
            </svg>
            <span>{preset.label}</span>
          </button>
        ))}
      </div>
      <div className="ed-panel-section">Premium shapes</div>
      <div className="ed-shapes-grid">
        {PREMIUM_SHAPES.map((preset) => (
          <button
            key={preset.label}
            type="button"
            className="ed-shape-btn"
            onClick={() => insertPremium(preset)}
            title={preset.label}
            data-testid={`shape-${preset.kind}`}
          >
            <svg viewBox="0 0 44 44" width="34" height="34" aria-hidden="true">
              <path d={preset.preview} fill={preset.fill} />
            </svg>
            <span>{preset.label}</span>
          </button>
        ))}
      </div>
      <ElementsExtras />
    </div>
  );
}

function TextPanel() {
  return (
    <div className="ed-panel-list">
      <p className="ed-panel-hint">Text blocks land centered — double-click text on the slide to edit it.</p>
      {TEXT_PRESETS.map((preset) => (
        <button key={preset.label} type="button" className="ed-text-btn" onClick={() => insertText(preset)}>
          <span style={{
            fontFamily: preset.fontFamily,
            fontSize: preset.fontSize > 60 ? 22 : preset.fontSize > 40 ? 17 : 13,
            fontWeight: preset.fontWeight,
          }}>
            {preset.label}
          </span>
        </button>
      ))}
    </div>
  );
}

const PANEL_WIDTH_KEY = "glybette.panelWidth";
const PANEL_MIN = 236;
const PANEL_MAX = 560;

/** Manual panel widening — users browsing dense media grids need more
 *  columns than the default rail affords. Drag the edge handle; the width
 *  persists across sessions. */
function usePanelWidth() {
  const [width, setWidth] = useState(() => {
    const saved = Number(localStorage.getItem(PANEL_WIDTH_KEY));
    return saved >= PANEL_MIN && saved <= PANEL_MAX ? saved : PANEL_MIN;
  });
  const dragState = useRef<{ startX: number; startWidth: number } | null>(null);
  // ref mirror so the drag handlers never go stale mid-gesture
  const widthRef = useRef(width);
  // persisting here rather than in endDrag: the final pointermove's state
  // update may not have flushed when pointerup fires, so a ref read there
  // lags a few px behind the true end position. effects flush with the
  // authoritative width — the drag simply writes a few extra times.
  useEffect(() => {
    widthRef.current = width;
    localStorage.setItem(PANEL_WIDTH_KEY, String(width));
  }, [width]);

  // plain handlers — a drag strip re-rendering with its panel is nothing,
  // and skipping memoization keeps the closure over widthRef trivially correct
  const onPointerDown = (e: React.PointerEvent) => {
    dragState.current = { startX: e.clientX, startWidth: widthRef.current };
    (e.target as HTMLElement).setPointerCapture(e.pointerId);
    document.body.style.userSelect = "none";
    document.body.style.cursor = "col-resize";
  };

  const onPointerMove = (e: React.PointerEvent) => {
    if (!dragState.current) return;
    const next = Math.min(PANEL_MAX, Math.max(PANEL_MIN, dragState.current.startWidth + (e.clientX - dragState.current.startX)));
    setWidth(next);
  };

  const endDrag = () => {
    if (!dragState.current) return;
    dragState.current = null;
    document.body.style.userSelect = "";
    document.body.style.cursor = "";
  };

  return { width, handleProps: { onPointerDown, onPointerMove, onPointerUp: endDrag, onPointerCancel: endDrag } };
}

export function Sidebar({
  uploadsApi,
  brandApi,
  projectsApi,
  currentDocumentId,
}: {
  uploadsApi: UploadsApi;
  brandApi: ComponentProps<typeof BrandPanel>["api"];
  projectsApi: ProjectsApi;
  currentDocumentId: string | null;
}) {
  const panelWidth = usePanelWidth();
  const [tab, setTab] = useState<Tab | null>("templates");
  const toggle = (id: Tab) => setTab((cur) => (cur === id ? null : id));
  const addBlankPage = () => {
    const { doc, activePageId, mutate, setActivePage } = useDocumentStore.getState();
    if (!doc) return;
    // addPage already inserts the page — applying insertPage again would duplicate it
    const { doc: next, page } = addPage(doc, activePageId ?? undefined);
    mutate(() => next);
    setActivePage(page.id);
  };

  return (
    <div className="ed-side">
      <nav className="ed-rail" aria-label="Editor panels">
        {TABS.map((t) => (
          <button
            key={t.id}
            type="button"
            className={`ed-railbtn ${tab === t.id ? "is-active" : ""}`}
            onClick={() => toggle(t.id)}
          >
            <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
              <path d={t.icon} />
            </svg>
            <span>{t.label}</span>
          </button>
        ))}
        <button type="button" className="ed-railbtn ed-rail-add" onClick={addBlankPage} title="Add blank page">
          <svg viewBox="0 0 24 24" width="19" height="19" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <path d="M12 5v14M5 12h14" />
          </svg>
          <span>Page</span>
        </button>
      </nav>
      {tab && (
        <aside className={`ed-panel ed-panel-${tab}`} aria-label={`${tab} panel`} style={{ width: panelWidth.width }}>
          <div
            className="ed-panel-resize"
            role="separator"
            aria-orientation="vertical"
            aria-label="Resize panel"
            title="Drag to resize"
            {...panelWidth.handleProps}
          />
          <div className="ed-panel-head">
            <strong>{TABS.find((t) => t.id === tab)?.label}</strong>
          </div>
          {tab === "templates" && <TemplatesPanel />}
          {tab === "elements" && <ElementsPanel />}
          {tab === "text" && <TextPanel />}
          {tab === "uploads" && <UploadsPanel api={uploadsApi} />}
          {tab === "brand" && <BrandPanel api={brandApi} uploadsApi={uploadsApi} />}
          {tab === "projects" && <ProjectsPanel api={projectsApi} currentDocumentId={currentDocumentId} />}
        </aside>
      )}
    </div>
  );
}
