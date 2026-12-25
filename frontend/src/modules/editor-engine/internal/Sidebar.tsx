import { useState } from "react";
import { addElement, addPage, newId } from "@core/document";
import type { ShapeKind, TextElement } from "@core/document";
import { useDocumentStore } from "./documentStore";
import { UploadsPanel } from "./UploadsPanel";
import { ElementsExtras } from "./ElementsPanelContent";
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
      <p className="ed-panel-hint">Shapes drop into the slide center, ready to move and restyle.</p>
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
        <aside className={`ed-panel ed-panel-${tab}`} aria-label={`${tab} panel`}>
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
