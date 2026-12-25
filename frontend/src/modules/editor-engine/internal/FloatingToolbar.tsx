import {
  duplicateElement,
  findElement,
  removeElement,
  reorderElement,
  updateElement,
} from "@core/document";
import type { Element, TextElement } from "@core/document";
import { useCameraStore } from "./cameraStore";
import { useDocumentStore } from "./documentStore";

const SWATCHES = ["#17171c", "#ffffff", "#6b6b76", "#a3c400", "#8b5cf6", "#ff6b57", "#6ec5ff", "#fbbf24"];

/**
 * The contextual pill floating above the current selection — Canva's inline
 * toolbar. Content adapts to the element type; position is derived from the
 * camera every render so it tracks pan/zoom/drag live.
 */
export function FloatingToolbar() {
  const doc = useDocumentStore((s) => s.doc);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const selectedId = useDocumentStore((s) => s.selectedId);
  const mutate = useDocumentStore((s) => s.mutate);
  const select = useDocumentStore((s) => s.select);
  const camera = useCameraStore((s) => s.camera);

  if (!doc || !activePageId || !selectedId) return null;
  const el = findElement(doc, activePageId, selectedId);
  if (!el) return null;

  const sx = (el.x - camera.centerX) * camera.zoom + camera.viewportWidth / 2;
  const sy = (el.y - camera.centerY) * camera.zoom + camera.viewportHeight / 2;
  const widthPx = el.width * camera.zoom;
  const centerX = Math.min(Math.max(sx + widthPx / 2, 180), camera.viewportWidth - 180);
  const top = Math.max(8, sy - 56);

  const patch = (p: Partial<Element>) =>
    mutate((d) => updateElement(d, activePageId, selectedId, p));
  const reorder = (dir: 1 | -1) =>
    mutate((d) => reorderElement(d, activePageId, selectedId, dir));

  const duplicate = () => {
    // pure op — compute the copy first, then apply as one mutation
    const { doc: next, element } = duplicateElement(doc, activePageId, selectedId);
    if (!element) return;
    mutate(() => next);
    select(element.id);
  };

  const remove = () => {
    mutate((d) => removeElement(d, activePageId, selectedId));
    select(null);
  };

  return (
    <div className="ed-toolbar" style={{ left: centerX, top }} role="toolbar" aria-label="Element tools">
      {el.type === "text" && <TextControls el={el} patch={patch} />}
      {el.type === "shape" && (
        <>
          <SwatchRow
            current={el.fill}
            onPick={(color) => patch({ fill: color } as Partial<Element>)}
          />
          <span className="ed-toolbar-sep" />
        </>
      )}
      <button type="button" className="ed-tbtn" onClick={() => reorder(-1)} title="Send backward" aria-label="Send backward">
        <svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 12V4m0 8-3-3m3 3 3-3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <button type="button" className="ed-tbtn" onClick={() => reorder(1)} title="Bring forward" aria-label="Bring forward">
        <svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 4v8m0-8L5 7m3-3 3 3" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <span className="ed-toolbar-sep" />
      <button type="button" className="ed-tbtn" onClick={duplicate} title="Duplicate (Ctrl+D)" aria-label="Duplicate">
        <svg viewBox="0 0 16 16" width="14" height="14"><rect x="5" y="5" width="9" height="9" rx="1.6" stroke="currentColor" fill="none" strokeWidth="1.4" /><path d="M11 5V3.6A1.6 1.6 0 0 0 9.4 2H3.6A1.6 1.6 0 0 0 2 3.6v5.8A1.6 1.6 0 0 0 3.6 11H5" stroke="currentColor" fill="none" strokeWidth="1.4" /></svg>
      </button>
      <button type="button" className="ed-tbtn ed-tbtn-danger" onClick={remove} title="Delete" aria-label="Delete">
        <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 4.5h9M6.3 4.5V3.2h3.4v1.3M4.7 4.5l.7 8.5a1.1 1.1 0 0 0 1.1 1h3a1.1 1.1 0 0 0 1.1-1l.7-8.5" stroke="currentColor" fill="none" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
    </div>
  );
}

function TextControls({
  el,
  patch,
}: {
  el: TextElement;
  patch: (p: Partial<Element>) => void;
}) {
  const bump = (delta: number) =>
    patch({ fontSize: Math.max(8, el.fontSize + delta) } as Partial<Element>);
  const cycleAlign = () => {
    const order = ["left", "center", "right"] as const;
    const next = order[(order.indexOf(el.align) + 1) % order.length]!;
    patch({ align: next } as Partial<Element>);
  };
  return (
    <>
      <button type="button" className="ed-tbtn" onClick={() => bump(-4)} title="Decrease font size" aria-label="Decrease font size">
        <svg viewBox="0 0 16 16" width="14" height="14"><path d="M4 8h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      <span className="ed-fontsize">{el.fontSize}</span>
      <button type="button" className="ed-tbtn" onClick={() => bump(4)} title="Increase font size" aria-label="Increase font size">
        <svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 4v8M4 8h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      <button
        type="button"
        className={`ed-tbtn ed-tbtn-bold ${el.fontWeight >= 600 ? "is-active" : ""}`}
        onClick={() => patch({ fontWeight: el.fontWeight >= 600 ? 400 : 700 } as Partial<Element>)}
        title="Bold"
        aria-label="Bold"
        aria-pressed={el.fontWeight >= 600}
      >
        B
      </button>
      <button type="button" className="ed-tbtn" onClick={cycleAlign} title={`Align: ${el.align}`} aria-label="Cycle alignment">
        <svg viewBox="0 0 16 16" width="14" height="14">
          {el.align === "left" && <path d="M2.5 4h11M2.5 8h7M2.5 12h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />}
          {el.align === "center" && <path d="M2.5 4h11M4.5 8h7M3.5 12h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />}
          {el.align === "right" && <path d="M2.5 4h11M6.5 8h7M4.5 12h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />}
        </svg>
      </button>
      <SwatchRow current={el.color} onPick={(color) => patch({ color } as Partial<Element>)} />
      <span className="ed-toolbar-sep" />
    </>
  );
}

function SwatchRow({ current, onPick }: { current: string; onPick: (color: string) => void }) {
  return (
    <span className="ed-swatches" role="group" aria-label="Color">
      {SWATCHES.map((color) => (
        <button
          key={color}
          type="button"
          className={`ed-swatch ${current === color ? "is-active" : ""}`}
          style={{ background: color }}
          onClick={() => onPick(color)}
          aria-label={`Color ${color}`}
          title={color}
        />
      ))}
    </span>
  );
}
