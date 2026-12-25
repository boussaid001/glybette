import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { useDocumentStore } from "./documentStore";

const SWATCHES = ["#17171c", "#ffffff", "#6b6b76", "#a3c400", "#8b5cf6", "#ff6b57", "#6ec5ff", "#fbbf24"];

/** Compact inline swatch row — the fast path for common colors. */
export function ColorSwatches({ current, onPick }: { current: string; onPick: (color: string) => void }) {
  const safe = current ?? "";
  return (
    <span className="ed-swatches" role="group" aria-label="Color">
      {SWATCHES.map((color) => (
        <button
          key={color}
          type="button"
          className={`ed-swatch ${safe.toLowerCase() === color.toLowerCase() ? "is-active" : ""}`}
          style={{ background: color }}
          onClick={() => onPick(color)}
          aria-label={`Color ${color}`}
          title={color}
        />
      ))}
      <ColorPickerButton current={safe || "#17171c"} onPick={onPick} />
    </span>
  );
}

const POP_W = 216;
const POP_H = 380;

/** The "+" swatch opening the full picker popover. Positioned in fixed
 *  viewport coordinates and clamped inside the window — the toolbar can sit
 *  anywhere, so anchoring to the tiny swatch overflowed the screen edges. */
export function ColorPickerButton({ current, onPick }: { current: string; onPick: (color: string) => void }) {
  const [open, setOpen] = useState(false);
  const [pos, setPos] = useState<{ left: number; top: number } | null>(null);
  const ref = useRef<HTMLSpanElement>(null);
  const popRef = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !popRef.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const toggle = () => {
    if (!open && ref.current) {
      const r = ref.current.getBoundingClientRect();
      const margin = 8;
      const left = Math.min(Math.max(r.left + r.width / 2 - POP_W / 2, margin), window.innerWidth - POP_W - margin);
      const above = r.top - POP_H - 10;
      const top = above > margin ? above : Math.min(r.bottom + 10, window.innerHeight - POP_H - margin);
      setPos({ left, top: Math.max(top, margin) });
    }
    setOpen((v) => !v);
  };

  return (
    <span className="ed-colorwrap" ref={ref}>
      <button
        type="button"
        className="ed-swatch ed-swatch-more"
        onClick={toggle}
        aria-label="Custom color"
        title="Custom color"
      >
        <svg viewBox="0 0 12 12" width="9" height="9"><path d="M6 2v8M2 6h8" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" /></svg>
      </button>
      {open && pos && createPortal(
        <div className="ed-colorpop" ref={popRef} style={{ position: "fixed", left: pos.left, top: pos.top, bottom: "auto", transform: "none" }}>
          <ColorPicker current={current} onPick={onPick} />
        </div>,
        document.querySelector(".ed-root") ?? document.body,
      )}
    </span>
  );
}

function hexToHsv(hex: string): { h: number; s: number; v: number } {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex);
  if (!m) return { h: 0, s: 0, v: 0 };
  const int = parseInt(m[1]!, 16);
  const r = ((int >> 16) & 255) / 255;
  const g = ((int >> 8) & 255) / 255;
  const b = (int & 255) / 255;
  const max = Math.max(r, g, b);
  const min = Math.min(r, g, b);
  const d = max - min;
  let h = 0;
  if (d !== 0) {
    if (max === r) h = ((g - b) / d) % 6;
    else if (max === g) h = (b - r) / d + 2;
    else h = (r - g) / d + 4;
    h *= 60;
    if (h < 0) h += 360;
  }
  return { h, s: max === 0 ? 0 : d / max, v: max };
}

function hsvToHex(h: number, s: number, v: number): string {
  const c = v * s;
  const x = c * (1 - Math.abs(((h / 60) % 2) - 1));
  const m = v - c;
  let rgb = [0, 0, 0];
  if (h < 60) rgb = [c, x, 0];
  else if (h < 120) rgb = [x, c, 0];
  else if (h < 180) rgb = [0, c, x];
  else if (h < 240) rgb = [0, x, c];
  else if (h < 300) rgb = [x, 0, c];
  else rgb = [c, 0, x];
  const to255 = (n: number) => Math.round((n + m) * 255).toString(16).padStart(2, "0");
  return `#${to255(rgb[0]!)}${to255(rgb[1]!)}${to255(rgb[2]!)}`;
}

/**
 * Full color picker: saturation/value field, hue slider, hex input, plus
 * document colors extracted from the current payload.
 */
export function ColorPicker({ current, onPick }: { current: string; onPick: (color: string) => void }) {
  const doc = useDocumentStore((s) => s.doc);
  const [hsv, setHsv] = useState(() => hexToHsv(current));
  const [hexInput, setHexInput] = useState(current);
  const fieldRef = useRef<HTMLDivElement>(null);
  const dragging = useRef(false);

  // document colors — unique fills/colors/backgrounds in use
  const docColors: string[] = [];
  if (doc) {
    const seen = new Set<string>();
    for (const page of doc.pages) {
      const bg = typeof page.background === "string" ? page.background : (page.background as { color?: string } | undefined)?.color ?? "";
      for (const c of [bg]) {
        if (typeof c !== "string") continue;
        const lc = c.toLowerCase();
        if (/^#[0-9a-f]{6}$/i.test(lc) && !seen.has(lc)) {
          seen.add(lc);
          docColors.push(lc);
        }
      }
      for (const el of page.elements) {
        const colors = [
          el.type === "text" ? el.color : "",
          el.type === "shape" ? el.fill : "",
        ];
        for (const c of colors) {
          if (typeof c !== "string") continue;
          const lc = c.toLowerCase();
          if (/^#[0-9a-f]{6}$/i.test(lc) && !seen.has(lc)) {
            seen.add(lc);
            docColors.push(lc);
          }
        }
      }
    }
  }

  const commit = (next: { h: number; s: number; v: number }) => {
    setHsv(next);
    const hex = hsvToHex(next.h, next.s, next.v);
    setHexInput(hex);
    onPick(hex);
  };

  const fieldPick = (clientX: number, clientY: number) => {
    const rect = fieldRef.current?.getBoundingClientRect();
    if (!rect) return;
    const s = Math.min(1, Math.max(0, (clientX - rect.left) / rect.width));
    const v = 1 - Math.min(1, Math.max(0, (clientY - rect.top) / rect.height));
    commit({ ...hsv, s, v });
  };

  return (
    <div className="ed-picker">
      <div
        ref={fieldRef}
        className="ed-picker-field"
        style={{ background: `linear-gradient(to top, #000, transparent), linear-gradient(to right, #fff, hsl(${hsv.h}, 100%, 50%))` }}
        onPointerDown={(e) => {
          dragging.current = true;
          (e.target as HTMLElement).setPointerCapture(e.pointerId);
          fieldPick(e.clientX, e.clientY);
        }}
        onPointerMove={(e) => dragging.current && fieldPick(e.clientX, e.clientY)}
        onPointerUp={() => (dragging.current = false)}
      >
        <span
          className="ed-picker-dot"
          style={{ left: `${hsv.s * 100}%`, top: `${(1 - hsv.v) * 100}%` }}
        />
      </div>
      <input
        className="ed-picker-hue"
        type="range"
        min={0}
        max={359}
        value={Math.round(hsv.h)}
        onChange={(e) => commit({ ...hsv, h: Number(e.target.value) })}
        aria-label="Hue"
      />
      <div className="ed-picker-hexrow">
        <span className="ed-picker-preview" style={{ background: hsvToHex(hsv.h, hsv.s, hsv.v) }} />
        <input
          className="ed-picker-hex"
          value={hexInput}
          onChange={(e) => {
            setHexInput(e.target.value);
            if (/^#[0-9a-f]{6}$/i.test(e.target.value)) {
              setHsv(hexToHsv(e.target.value));
              onPick(e.target.value);
            }
          }}
          aria-label="Hex color"
          spellCheck={false}
        />
      </div>
      {docColors.length > 0 && (
        <div className="ed-picker-docrow">
          <span className="ed-picker-caption">Document</span>
          <span className="ed-swatches">
            {docColors.slice(0, 8).map((c) => (
              <button key={c} type="button" className="ed-swatch" style={{ background: c }} onClick={() => { setHexInput(c); setHsv(hexToHsv(c)); onPick(c); }} aria-label={`Color ${c}`} />
            ))}
          </span>
        </div>
      )}
    </div>
  );
}
