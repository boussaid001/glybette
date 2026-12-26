import { useEffect, useRef, useState } from "react";
import {
  alignElements,
  distributeElements,
  duplicateElements,
  findElement,
  groupElements,
  removeElements,
  reorderElement,
  reorderElementTo,
  ungroupElements,
  updateElements,
} from "@core/document";
import type { AlignMode, Element, ImageElement, LineElement, TextElement, VideoElement } from "@core/document";
import { useCameraStore } from "./cameraStore";
import { useDocumentStore } from "./documentStore";
import { ColorSwatches } from "./ColorControl";
import { FontPicker } from "./FontPicker";
import { AnimationMenu } from "./AnimationMenu";
import { ChartEditor } from "./ChartEditor";

/**
 * The contextual pill floating above the current selection. Single-element
 * selections get type-specific controls; multi-selections get align,
 * distribute and grouping. Position tracks the camera live.
 */
export function FloatingToolbar() {
  const doc = useDocumentStore((s) => s.doc);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const selectedIds = useDocumentStore((s) => s.selectedIds);
  const mutate = useDocumentStore((s) => s.mutate);
  const select = useDocumentStore((s) => s.select);
  const camera = useCameraStore((s) => s.camera);
  const pillRef = useRef<HTMLDivElement>(null);
  const [width, setWidth] = useState(0);
  const [chartEditOpen, setChartEditOpen] = useState(false);
  useEffect(() => {
    const node = pillRef.current;
    if (!node) return;
    const ro = new ResizeObserver(() => setWidth(node.offsetWidth));
    ro.observe(node);
    return () => ro.disconnect();
  }, []);

  if (!doc || !activePageId || selectedIds.length === 0) return null;
  const page = doc.pages.find((p) => p.id === activePageId);
  if (!page) return null;
  const els = page.elements.filter((el) => selectedIds.includes(el.id));
  if (els.length === 0) return null;

  const primary = findElement(doc, activePageId, selectedIds[selectedIds.length - 1]!);
  if (!primary) return null;

  // anchor: center-top of the selection's combined bounding box
  const left = Math.min(...els.map((e) => e.x));
  const right = Math.max(...els.map((e) => e.x + e.width));
  const top = Math.min(...els.map((e) => e.y));
  const sx = (left - camera.centerX) * camera.zoom + camera.viewportWidth / 2;
  const sy = (top - camera.centerY) * camera.zoom + camera.viewportHeight / 2;
  const topPx = Math.max(8, sy - 56);

  // anchor first, then clamp by the measured width once it exists — the pill
  // changes size constantly (type-specific controls), so no magic numbers
  const rawX = sx + ((right - left) * camera.zoom) / 2;
  const half = width / 2 + 10;
  const centerX =
    width === 0
      ? rawX
      : Math.min(Math.max(rawX, half), Math.max(half, camera.viewportWidth - half));

  const patch = (p: Partial<Element>) =>
    mutate((d) => updateElements(d, activePageId, selectedIds, p));
  const multi = selectedIds.length > 1;
  const grouped = els.some((e) => e.groupId);

  const duplicate = () => {
    const { doc: next, copies } = duplicateElements(doc, activePageId, selectedIds);
    if (copies.length === 0) return;
    mutate(() => next);
    select(copies.map((c) => c.id));
  };

  const remove = () => {
    mutate((d) => removeElements(d, activePageId, selectedIds));
    select(null);
  };

  return (
    <div ref={pillRef} className="ed-toolbar" style={{ left: centerX, top: topPx }} role="toolbar" aria-label="Element tools">
      {primary.type === "text" && !multi && <TextControls el={primary} patch={patch} />}
      {primary.type === "shape" && !multi && (
        <>
          <ColorSwatches
            current={primary.fill}
            onPick={(color) => patch({ fill: color } as Partial<Element>)}
          />
          <span className="ed-toolbar-sep" />
        </>
      )}
      {primary.type === "image" && !multi && <ImageControls el={primary} patch={patch} />}
      {primary.type === "icon" && !multi && (
        <>
          <ColorSwatches current={primary.color} onPick={(color) => patch({ color } as Partial<Element>)} />
          <span className="ed-toolbar-sep" />
        </>
      )}
      {primary.type === "line" && !multi && <LineControls el={primary} patch={patch} />}
      {primary.type === "video" && !multi && <VideoControls el={primary} patch={patch} />}
      {primary.type === "chart" && !multi && (
        <button
          type="button"
          className="ed-ft-btn ed-ft-editdata"
          onClick={() => setChartEditOpen((v) => !v)}
          title="Edit chart data"
          data-testid="chart-edit-open"
        >
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2" /></svg>
          Edit data
        </button>
      )}

      {multi && <MultiControls ids={selectedIds} />}

      {/* layer order dropdown */}
      {!multi && (
        <LayerMenu
          onStep={(dir) => mutate((d) => reorderElement(d, activePageId, selectedIds[0]!, dir))}
          onJump={(pos) => mutate((d) => reorderElementTo(d, activePageId, selectedIds[0]!, pos))}
        />
      )}

      {/* group / ungroup */}
      {multi && (
        <button type="button" className="ed-tbtn ed-tbtn-wide" title="Group (Ctrl+G)" aria-label="Group"
          onClick={() => mutate((d) => groupElements(d, activePageId, selectedIds))}>
          Group
        </button>
      )}
      {grouped && !multi && (
        <button type="button" className="ed-tbtn ed-tbtn-wide" title="Ungroup (Ctrl+Shift+G)" aria-label="Ungroup"
          onClick={() => mutate((d) => ungroupElements(d, activePageId, selectedIds))}>
          Ungroup
        </button>
      )}

      {/* opacity + position + flip popovers — single selection only */}
      {!multi && <AnimationMenu el={primary} patch={patch} />}
      {!multi && <OpacityControl el={primary} patch={patch} />}
      {!multi && (primary.type === "shape" || primary.type === "image" || primary.type === "video") && (
        <>
          <button type="button" className="ed-tbtn" title="Flip horizontal" aria-label="Flip horizontal"
            onClick={() => patch({ flipX: !primary.flipX } as Partial<Element>)}>
            <svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 2v12M6 4 2.5 8 6 12M10 4l3.5 4L10 12" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
          <button type="button" className="ed-tbtn" title="Flip vertical" aria-label="Flip vertical"
            onClick={() => patch({ flipY: !primary.flipY } as Partial<Element>)}>
            <svg viewBox="0 0 16 16" width="14" height="14"><path d="M2 8h12M4 6 8 2.5 12 6M4 10l4 3.5L12 10" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        </>
      )}
      {!multi && <PositionControl el={primary} patch={patch} />}

      <button
        type="button"
        className={`ed-tbtn ${primary.locked ? "is-active" : ""}`}
        title={primary.locked ? "Unlock" : "Lock"}
        aria-label={primary.locked ? "Unlock" : "Lock"}
        aria-pressed={Boolean(primary.locked)}
        onClick={() => patch({ locked: !primary.locked } as Partial<Element>)}
      >
        <svg viewBox="0 0 16 16" width="14" height="14">
          {primary.locked
            ? <><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" stroke="currentColor" fill="none" strokeWidth="1.4" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0" stroke="currentColor" fill="none" strokeWidth="1.4" /></>
            : <><rect x="3.5" y="7" width="9" height="6.5" rx="1.5" stroke="currentColor" fill="none" strokeWidth="1.4" /><path d="M5.5 7V5a2.5 2.5 0 0 1 5 0v2" stroke="currentColor" fill="none" strokeWidth="1.4" /></>}
        </svg>
      </button>

      <span className="ed-toolbar-sep" />
      <button type="button" className="ed-tbtn" onClick={duplicate} title="Duplicate (Ctrl+D)" aria-label="Duplicate">
        <svg viewBox="0 0 16 16" width="14" height="14"><rect x="5" y="5" width="9" height="9" rx="1.6" stroke="currentColor" fill="none" strokeWidth="1.4" /><path d="M11 5V3.6A1.6 1.6 0 0 0 9.4 2H3.6A1.6 1.6 0 0 0 2 3.6v5.8A1.6 1.6 0 0 0 3.6 11H5" stroke="currentColor" fill="none" strokeWidth="1.4" /></svg>
      </button>
      <button type="button" className="ed-tbtn ed-tbtn-danger" onClick={remove} title="Delete" aria-label="Delete">
        <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3.5 4.5h9M6.3 4.5V3.2h3.4v1.3M4.7 4.5l.7 8.5a1.1 1.1 0 0 0 1.1 1h3a1.1 1.1 0 0 0 1.1-1l.7-8.5" stroke="currentColor" fill="none" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {chartEditOpen && primary.type === "chart" && (
        <ChartEditor
          element={primary}
          anchor={{ x: centerX - 160, y: topPx + 52 }}
          onClose={() => setChartEditOpen(false)}
        />
      )}
    </div>
  );
}

/* ---- multi-select: align + distribute ---- */

function MultiControls({ ids }: { ids: string[] }) {
  const mutate = useDocumentStore((s) => s.mutate);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  if (!activePageId) return null;
  const align = (mode: AlignMode) => {
    mutate((d) => alignElements(d, activePageId, ids, mode));
    setOpen(false);
  };
  return (
    <div className="ed-tmenuwrap" ref={ref}>
      <button type="button" className="ed-tbtn ed-tbtn-wide" onClick={() => setOpen((v) => !v)} title="Align & distribute">
        Align
      </button>
      {open && (
        <div className="ed-tmenu" role="menu">
          {(["left", "centerX", "right", "top", "centerY", "bottom"] as const).map((mode) => (
            <button key={mode} type="button" onClick={() => align(mode)}>
              {{ left: "Align left", centerX: "Center horizontally", right: "Align right", top: "Align top", centerY: "Center vertically", bottom: "Align bottom" }[mode]}
            </button>
          ))}
          {ids.length > 2 && (
            <>
              <hr />
              <button type="button" onClick={() => { mutate((d) => distributeElements(d, activePageId, ids, "horizontal")); setOpen(false); }}>
                Distribute horizontally
              </button>
              <button type="button" onClick={() => { mutate((d) => distributeElements(d, activePageId, ids, "vertical")); setOpen(false); }}>
                Distribute vertically
              </button>
            </>
          )}
        </div>
      )}
    </div>
  );
}

/* ---- z-order dropdown ---- */

function LayerMenu({ onStep, onJump }: { onStep: (dir: 1 | -1) => void; onJump: (pos: "front" | "back") => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <div className="ed-tmenuwrap" ref={ref}>
      <button type="button" className="ed-tbtn" onClick={() => setOpen((v) => !v)} title="Arrange" aria-label="Arrange">
        <svg viewBox="0 0 16 16" width="14" height="14"><path d="M3 6h10M5 9.5h10M7 13h10" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /><path d="M4 3.5 2.5 5l1.5 1.5" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div className="ed-tmenu" role="menu">
          <button type="button" onClick={() => { onJump("front"); setOpen(false); }}>Bring to front</button>
          <button type="button" onClick={() => { onStep(1); setOpen(false); }}>Bring forward</button>
          <button type="button" onClick={() => { onStep(-1); setOpen(false); }}>Send backward</button>
          <button type="button" onClick={() => { onJump("back"); setOpen(false); }}>Send to back</button>
        </div>
      )}
    </div>
  );
}

/* ---- opacity slider popover ---- */

function OpacityControl({ el, patch }: { el: Element; patch: (p: Partial<Element>) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <div className="ed-tmenuwrap" ref={ref}>
      <button type="button" className="ed-tbtn" onClick={() => setOpen((v) => !v)} title="Opacity" aria-label="Opacity">
        <svg viewBox="0 0 16 16" width="14" height="14"><circle cx="8" cy="8" r="5.5" stroke="currentColor" fill="none" strokeWidth="1.4" /><path d="M8 2.5a5.5 5.5 0 0 1 0 11Z" fill="currentColor" opacity=".55" /></svg>
      </button>
      {open && (
        <div className="ed-tmenu ed-opacitymenu">
          <label>
            Opacity
            <span>{Math.round(el.opacity * 100)}%</span>
          </label>
          <input
            type="range"
            min={5}
            max={100}
            value={Math.round(el.opacity * 100)}
            onChange={(e) => patch({ opacity: Number(e.target.value) / 100 } as Partial<Element>)}
          />
        </div>
      )}
    </div>
  );
}

/* ---- numeric position popover ---- */

function PositionControl({ el, patch }: { el: Element; patch: (p: Partial<Element>) => void }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const num = (key: "x" | "y" | "width" | "height" | "rotation", label: string) => (
    <label className="ed-posfield" key={key}>
      <span>{label}</span>
      <input
        type="number"
        value={Math.round(el[key])}
        onChange={(e) => {
          const v = Number(e.target.value);
          if (Number.isFinite(v)) patch({ [key]: v } as Partial<Element>);
        }}
      />
    </label>
  );
  return (
    <div className="ed-tmenuwrap" ref={ref}>
      <button type="button" className="ed-tbtn" onClick={() => setOpen((v) => !v)} title="Position" aria-label="Position">
        <svg viewBox="0 0 16 16" width="14" height="14"><path d="M8 1.5v13M1.5 8h13" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" /><circle cx="8" cy="8" r="2.6" stroke="currentColor" fill="none" strokeWidth="1.4" /></svg>
      </button>
      {open && (
        <div className="ed-tmenu ed-posmenu">
          {num("x", "X")}
          {num("y", "Y")}
          {num("width", "W")}
          {num("height", "H")}
          {num("rotation", "∠")}
        </div>
      )}
    </div>
  );
}

/* ---- text controls ---- */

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
      <FontPicker el={el} patch={patch} />
      <span className="ed-toolbar-sep" />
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
        title="Bold" aria-label="Bold" aria-pressed={el.fontWeight >= 600}
      >
        B
      </button>
      <button
        type="button"
        className={`ed-tbtn ed-tbtn-italic ${el.italic ? "is-active" : ""}`}
        onClick={() => patch({ italic: !el.italic } as Partial<Element>)}
        title="Italic" aria-label="Italic" aria-pressed={Boolean(el.italic)}
      >
        I
      </button>
      <button
        type="button"
        className={`ed-tbtn ed-tbtn-underline ${el.underline ? "is-active" : ""}`}
        onClick={() => patch({ underline: !el.underline } as Partial<Element>)}
        title="Underline" aria-label="Underline" aria-pressed={Boolean(el.underline)}
      >
        U
      </button>
      <button
        type="button"
        className={`ed-tbtn ed-tbtn-strike ${el.strikethrough ? "is-active" : ""}`}
        onClick={() => patch({ strikethrough: !el.strikethrough } as Partial<Element>)}
        title="Strikethrough" aria-label="Strikethrough" aria-pressed={Boolean(el.strikethrough)}
      >
        S
      </button>
      <button
        type="button"
        className={`ed-tbtn ed-tbtn-wide ${el.uppercase ? "is-active" : ""}`}
        onClick={() => patch({ uppercase: !el.uppercase } as Partial<Element>)}
        title="Uppercase" aria-label="Uppercase" aria-pressed={Boolean(el.uppercase)}
      >
        AA
      </button>
      <button type="button" className="ed-tbtn" onClick={cycleAlign} title={`Align: ${el.align}`} aria-label="Cycle alignment">
        <svg viewBox="0 0 16 16" width="14" height="14">
          {el.align === "left" && <path d="M2.5 4h11M2.5 8h7M2.5 12h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />}
          {el.align === "center" && <path d="M2.5 4h11M4.5 8h7M3.5 12h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />}
          {el.align === "right" && <path d="M2.5 4h11M6.5 8h7M4.5 12h9" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />}
        </svg>
      </button>
      <SpacingControl el={el} patch={patch} />
      <EffectsMenu el={el} patch={patch} />
      <ColorSwatches current={el.color} onPick={(color) => patch({ color } as Partial<Element>)} />
      <span className="ed-toolbar-sep" />
    </>
  );
}

/* ---- letter spacing + line height popover ---- */

function SpacingControl({
  el,
  patch,
}: {
  el: TextElement;
  patch: (p: Partial<Element>) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return (
    <div className="ed-tmenuwrap" ref={ref}>
      <button type="button" className="ed-tbtn" onClick={() => setOpen((v) => !v)} title="Spacing" aria-label="Spacing" aria-expanded={open}>
        <svg viewBox="0 0 16 16" width="14" height="14"><path d="M2.5 4v8M13.5 4v8M2.5 8h11M6 5.5 4.5 8 6 10.5M10 5.5 11.5 8 10 10.5" stroke="currentColor" strokeWidth="1.3" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && (
        <div className="ed-tmenu ed-spacingmenu" role="menu">
          <label className="ed-spacing-row">
            <span>Letter spacing</span>
            <input
              type="range" min={-2} max={20} step={0.5}
              value={el.letterSpacing ?? 0}
              onChange={(e) => patch({ letterSpacing: Number(e.target.value) } as Partial<Element>)}
              aria-label="Letter spacing"
            />
            <em>{(el.letterSpacing ?? 0).toFixed(1)}</em>
          </label>
          <label className="ed-spacing-row">
            <span>Line height</span>
            <input
              type="range" min={0.8} max={2.5} step={0.05}
              value={el.lineHeight}
              onChange={(e) => patch({ lineHeight: Number(e.target.value) } as Partial<Element>)}
              aria-label="Line height"
            />
            <em>{el.lineHeight.toFixed(2)}</em>
          </label>
        </div>
      )}
    </div>
  );
}

/* ---- text effects dropdown ---- */

const EFFECTS: { type: NonNullable<TextElement["effect"]>["type"]; label: string; sample: string }[] = [
  { type: "none", label: "None", sample: "Aa" },
  { type: "shadow", label: "Shadow", sample: "Aa" },
  { type: "lift", label: "Lift", sample: "Aa" },
  { type: "outline", label: "Outline", sample: "Aa" },
  { type: "hollow", label: "Hollow", sample: "Aa" },
  { type: "background", label: "Background", sample: "Aa" },
];

function EffectsMenu({
  el,
  patch,
}: {
  el: TextElement;
  patch: (p: Partial<Element>) => void;
}) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  const current = el.effect?.type ?? "none";
  return (
    <div className="ed-tmenuwrap" ref={ref}>
      <button type="button" className="ed-tbtn ed-tbtn-wide" onClick={() => setOpen((v) => !v)} title="Text effects" aria-label="Text effects" aria-expanded={open}>
        Effects
      </button>
      {open && (
        <div className="ed-tmenu ed-effectsmenu" role="menu">
          {EFFECTS.map((fx) => (
            <button
              key={fx.type}
              type="button"
              className={current === fx.type ? "is-current" : ""}
              onClick={() => {
                patch({
                  effect: fx.type === "none" ? undefined : { type: fx.type },
                } as Partial<Element>);
                setOpen(false);
              }}
            >
              <span className={`ed-fx-sample ed-fx-${fx.type}`}>{fx.sample}</span>
              {fx.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}


/* ---- image: crop, filters, adjust, frames ---- */

const FILTERS: { id: NonNullable<ImageElement["filter"]>; label: string }[] = [
  { id: "none", label: "Original" },
  { id: "grayscale", label: "Grayscale" },
  { id: "sepia", label: "Sepia" },
  { id: "vintage", label: "Vintage" },
  { id: "warm", label: "Warm" },
  { id: "cool", label: "Cool" },
  { id: "dramatic", label: "Dramatic" },
];

function usePopover() {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);
  return { open, setOpen, ref };
}


/** Video + gif transport suite — play/pause as a quiet icon button, then the
 *  playback popover (speed, loop, sound) and trim window, the exact anatomy
 *  of Canva's video toolbar minus the timeline furniture. */
function VideoControls({
  el,
  patch,
}: {
  el: VideoElement;
  patch: (p: Partial<Element>) => void;
}) {
  const playback = usePopover();
  const trim = usePopover();
  const rate = el.playbackRate ?? 1;
  const isGif = Boolean(el.loop) && el.playing !== false && el.trimEnd == null && rate === 1;

  return (
    <>
      <button
        type="button"
        className={`ed-tbtn ed-tbtn-transport${el.playing ? " is-playing" : ""}`}
        onClick={() => patch({ playing: !el.playing } as Partial<Element>)}
        title={el.playing ? "Pause" : "Play"}
        aria-label={el.playing ? "Pause" : "Play"}
        data-testid="video-playpause"
      >
        {el.playing
          ? <svg viewBox="0 0 16 16" width="13" height="13"><rect x="3.5" y="3" width="3" height="10" rx="0.8" fill="currentColor" /><rect x="9.5" y="3" width="3" height="10" rx="0.8" fill="currentColor" /></svg>
          : <svg viewBox="0 0 16 16" width="13" height="13"><path d="M5 3.2v9.6c0 .9 1 1.5 1.8 1l7.4-4.8c.7-.5.7-1.5 0-2L6.8 2.2c-.8-.5-1.8.1-1.8 1Z" fill="currentColor" /></svg>}
      </button>

      <div className="ed-tmenuwrap" ref={playback.ref}>
        <button
          type="button"
          className="ed-tbtn ed-tbtn-wide"
          onClick={() => playback.setOpen((v) => !v)}
          title="Playback — speed, loop, sound"
          aria-label="Playback"
          aria-expanded={playback.open}
          data-testid="video-playback-open"
        >
          Playback
        </button>
        {playback.open && (
          <div className="ed-tmenu ed-spacingmenu" role="menu">
            <label className="ed-spacing-row">
              <span>Speed</span>
              <input
                type="range" min={0.25} max={2} step={0.05}
                value={rate}
                onChange={(e) => patch({ playbackRate: Number(e.target.value) } as Partial<Element>)}
                aria-label="Speed"
                data-testid="video-speed"
              />
              <em>{rate.toFixed(2).replace(/\.?0+$/, "")}×</em>
            </label>
            <button
              type="button"
              className={`ed-tbtn-wide ed-playback-toggle${el.loop ? " is-on" : ""}`}
              onClick={() => patch({ loop: !el.loop } as Partial<Element>)}
              data-testid="video-loop"
            >
              <span>Loop</span>
              <i className="ed-switch" aria-hidden="true" />
            </button>
            <button
              type="button"
              className={`ed-tbtn-wide ed-playback-toggle${el.muted === false ? " is-on" : ""}`}
              onClick={() => patch({ muted: el.muted === false ? true : false } as Partial<Element>)}
              title="Videos are silent by default — enable sound deliberately"
              data-testid="video-sound"
            >
              <span>Sound</span>
              <i className="ed-switch" aria-hidden="true" />
            </button>
            {isGif && <p className="ed-playback-hint">GIF playback — looping animation</p>}
          </div>
        )}
      </div>

      <div className="ed-tmenuwrap" ref={trim.ref}>
        <button
          type="button"
          className="ed-tbtn ed-tbtn-wide"
          onClick={() => trim.setOpen((v) => !v)}
          title="Trim — choose where the clip starts and ends"
          aria-label="Trim"
          aria-expanded={trim.open}
          data-testid="video-trim-open"
        >
          Trim
        </button>
        {trim.open && (
          <div className="ed-tmenu ed-spacingmenu" role="menu">
            {([
              ["trimStart", "Starts at", el.trimStart ?? 0],
              ["trimEnd", "Ends at", el.trimEnd ?? 0],
            ] as const).map(([key, label, value]) => (
              <label key={key} className="ed-spacing-row ed-trim-row">
                <span>{label}</span>
                <input
                  type="number" min={0} step={0.5}
                  value={value || ""}
                  placeholder={key === "trimEnd" ? "end" : "0"}
                  onChange={(e) => {
                    const v = e.target.value === "" ? undefined : Math.max(0, Number(e.target.value));
                    patch({ [key]: v } as Partial<Element>);
                  }}
                  aria-label={label}
                  data-testid={`video-${key}`}
                />
                <em>s</em>
              </label>
            ))}
            <p className="ed-playback-hint">Leave “Ends at” empty to play to the end.</p>
            {(el.trimStart != null || el.trimEnd != null) && (
              <button
                type="button"
                className="ed-tbtn-wide ed-resetadjust"
                onClick={() => patch({ trimStart: undefined, trimEnd: undefined } as Partial<Element>)}
              >
                Reset trim
              </button>
            )}
          </div>
        )}
      </div>
      <span className="ed-toolbar-sep" />
    </>
  );
}

function ImageControls({
  el,
  patch,
}: {
  el: ImageElement;
  patch: (p: Partial<Element>) => void;
}) {
  const filters = usePopover();
  const adjust = usePopover();
  const frames = usePopover();
  const setCropMode = useDocumentStore((s) => s.setCropElementId);

  const adj = el.adjust ?? { brightness: 0, contrast: 0, saturation: 0, blur: 0 };
  const patchAdjust = (key: keyof typeof adj, value: number) =>
    patch({ adjust: { ...adj, [key]: value } } as Partial<Element>);

  return (
    <>
      <button
        type="button"
        className="ed-tbtn ed-tbtn-wide"
        title="Crop"
        aria-label="Crop"
        onClick={() => setCropMode(el.id)}
      >
        Crop
      </button>

      <div className="ed-tmenuwrap" ref={filters.ref}>
        <button type="button" className="ed-tbtn ed-tbtn-wide" onClick={() => filters.setOpen((v) => !v)} title="Filters" aria-label="Filters" aria-expanded={filters.open}>
          Filters
        </button>
        {filters.open && (
          <div className="ed-tmenu ed-effectsmenu" role="menu">
            {FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                className={(el.filter ?? "none") === f.id ? "is-current" : ""}
                onClick={() => {
                  patch({ filter: f.id === "none" ? undefined : f.id } as Partial<Element>);
                  filters.setOpen(false);
                }}
              >
                {f.label}
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="ed-tmenuwrap" ref={adjust.ref}>
        <button type="button" className="ed-tbtn ed-tbtn-wide" onClick={() => adjust.setOpen((v) => !v)} title="Adjust" aria-label="Adjust" aria-expanded={adjust.open}>
          Adjust
        </button>
        {adjust.open && (
          <div className="ed-tmenu ed-spacingmenu" role="menu">
            {([
              ["brightness", "Brightness", -100, 100],
              ["contrast", "Contrast", -100, 100],
              ["saturation", "Saturation", -100, 100],
              ["blur", "Blur", 0, 100],
            ] as const).map(([key, label, min, max]) => (
              <label key={key} className="ed-spacing-row">
                <span>{label}</span>
                <input
                  type="range" min={min} max={max} step={1}
                  value={adj[key]}
                  onChange={(e) => patchAdjust(key, Number(e.target.value))}
                  aria-label={label}
                />
                <em>{adj[key]}</em>
              </label>
            ))}
            <button
              type="button"
              className="ed-tbtn-wide ed-resetadjust"
              onClick={() => patch({ adjust: undefined } as Partial<Element>)}
            >
              Reset
            </button>
          </div>
        )}
      </div>

      <div className="ed-tmenuwrap" ref={frames.ref}>
        <button type="button" className="ed-tbtn" onClick={() => frames.setOpen((v) => !v)} title="Frame" aria-label="Frame" aria-expanded={frames.open}>
          <svg viewBox="0 0 16 16" width="14" height="14"><rect x="2.5" y="2.5" width="11" height="11" rx="2" stroke="currentColor" strokeWidth="1.4" fill="none" /><circle cx="8" cy="8" r="2.6" stroke="currentColor" strokeWidth="1.2" fill="none" /></svg>
        </button>
        {frames.open && (
          <div className="ed-tmenu ed-effectsmenu" role="menu">
            {([
              ["none", "No frame"],
              ["rounded", "Rounded"],
              ["circle", "Circle"],
              ["diamond", "Diamond"],
            ] as const).map(([id, label]) => (
              <button
                key={id}
                type="button"
                className={(el.frame ?? "none") === id ? "is-current" : ""}
                onClick={() => {
                  patch({ frame: id === "none" ? undefined : id } as Partial<Element>);
                  frames.setOpen(false);
                }}
              >
                {label}
              </button>
            ))}
          </div>
        )}
      </div>
      <span className="ed-toolbar-sep" />
    </>
  );
}


/* ---- rich line controls: color, width, dash, arrows ---- */

function LineControls({
  el,
  patch,
}: {
  el: LineElement;
  patch: (p: Partial<Element>) => void;
}) {
  const width = usePopover();
  return (
    <>
      <ColorSwatches current={el.stroke} onPick={(color) => patch({ stroke: color } as Partial<Element>)} />
      <div className="ed-tmenuwrap" ref={width.ref}>
        <button type="button" className="ed-tbtn ed-tbtn-wide" onClick={() => width.setOpen((v) => !v)} title="Line weight" aria-label="Line weight" aria-expanded={width.open}>
          {el.strokeWidth}px
        </button>
        {width.open && (
          <div className="ed-tmenu ed-spacingmenu" role="menu">
            <label className="ed-spacing-row">
              <span>Weight</span>
              <input
                type="range" min={1} max={24} step={1}
                value={el.strokeWidth}
                onChange={(e) => patch({ strokeWidth: Number(e.target.value) } as Partial<Element>)}
                aria-label="Line weight"
              />
              <em>{el.strokeWidth}</em>
            </label>
          </div>
        )}
      </div>
      <button
        type="button"
        className={`ed-tbtn ${el.dash ? "is-active" : ""}`}
        title="Dashed" aria-label="Dashed" aria-pressed={Boolean(el.dash)}
        onClick={() => patch({ dash: !el.dash } as Partial<Element>)}
      >
        <svg viewBox="0 0 16 16" width="14" height="14"><path d="M2 8h2.5M6.75 8h2.5M11.5 8H14" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      <button
        type="button"
        className={`ed-tbtn ${el.arrowEnd ? "is-active" : ""}`}
        title="Arrowhead" aria-label="Arrowhead" aria-pressed={Boolean(el.arrowEnd)}
        onClick={() => patch({ arrowEnd: !el.arrowEnd } as Partial<Element>)}
      >
        <svg viewBox="0 0 16 16" width="14" height="14"><path d="M2 8h9m0 0-3.5-3.5M11 8l-3.5 3.5" stroke="currentColor" strokeWidth="1.5" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      <span className="ed-toolbar-sep" />
    </>
  );
}
