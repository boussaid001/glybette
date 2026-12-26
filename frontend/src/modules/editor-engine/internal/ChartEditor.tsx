import { useEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { updateElements } from "@core/document";
import type { ChartElement } from "@core/document";
import { useDocumentStore } from "./documentStore";

/**
 * The chart data editor — every number, label and color in a chart is
 * editable live. Opens as a floating card when a chart is selected and
 * "Edit data" is pressed; changes write through the document store, so
 * undo, autosave and multiplayer sync treat them like any other edit.
 */
export function ChartEditor({
  element,
  anchor,
  onClose,
}: {
  element: ChartElement;
  anchor: { x: number; y: number };
  onClose: () => void;
}) {
  const mutate = useDocumentStore((s) => s.mutate);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const onDown = (e: MouseEvent) => {
      if (ref.current && !ref.current.contains(e.target as Node)) onClose();
    };
    window.addEventListener("mousedown", onDown, true);
    return () => window.removeEventListener("mousedown", onDown, true);
  }, [onClose]);

  const patch = (partial: Partial<Pick<ChartElement, "labels" | "values" | "colors">>) => {
    if (!activePageId) return;
    mutate((d) => updateElements(d, activePageId, [element.id], partial));
  };

  const setLabel = (i: number, label: string) => {
    const labels = [...element.labels];
    labels[i] = label;
    patch({ labels });
  };
  const setValue = (i: number, raw: string) => {
    const value = Number(raw);
    if (!Number.isFinite(value)) return;
    const values = [...element.values];
    values[i] = value;
    patch({ values });
  };
  const setColor = (i: number, color: string) => {
    const colors = [...element.colors];
    colors[i] = color;
    patch({ colors });
  };
  const addRow = () => {
    patch({
      labels: [...element.labels, `Item ${element.labels.length + 1}`],
      values: [...element.values, 50],
      colors: [...element.colors, "#8b5cf6"],
    });
  };
  const removeRow = (i: number) => {
    if (element.values.length <= 1) return;
    patch({
      labels: element.labels.filter((_, j) => j !== i),
      values: element.values.filter((_, j) => j !== i),
      colors: element.colors.filter((_, j) => j !== i),
    });
  };

  // clamp inside the viewport
  const x = Math.max(12, Math.min(anchor.x, window.innerWidth - 330));
  const y = Math.max(12, Math.min(anchor.y, window.innerHeight - 420));

  const single = element.chartType === "progress" || element.chartType === "gauge";

  return createPortal(
    <div className="ed-chartedit" ref={ref} style={{ left: x, top: y }} data-testid="chart-editor">
      <div className="ed-chartedit-head">
        <strong>Chart data</strong>
        <button className="ed-iconbtn" onClick={onClose} title="Close">
          <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round"><path d="M18 6 6 18M6 6l12 12" /></svg>
        </button>
      </div>
      <div className="ed-chartedit-rows">
        {element.values.map((value, i) => (
          <div className="ed-chartedit-row" key={i}>
            <label
              className="ed-chartedit-swatch"
              style={{ background: element.colors[i % element.colors.length] ?? "#8b5cf6" }}
              title="Series color"
            >
              <input
                type="color"
                className="ed-chartedit-color"
                value={toHex(element.colors[i % element.colors.length] ?? "#8b5cf6")}
                onChange={(e) => setColor(i, e.target.value)}
                data-testid={`chart-color-${i}`}
              />
            </label>
            <input
              className="ed-chartedit-label"
              value={element.labels[i] ?? ""}
              onChange={(e) => setLabel(i, e.target.value)}
              placeholder="Label"
              disabled={single && i > 0}
            />
            <input
              className="ed-chartedit-value"
              type="number"
              value={value}
              onChange={(e) => setValue(i, e.target.value)}
              data-testid={`chart-value-${i}`}
            />
            {element.values.length > 1 && (
              <button className="ed-chartedit-del" onClick={() => removeRow(i)} title="Remove row">
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><path d="M5 12h14" /></svg>
              </button>
            )}
          </div>
        ))}
      </div>
      {!single && (
        <button className="ed-chartedit-add" onClick={addRow} data-testid="chart-add-row">
          <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round"><path d="M12 5v14M5 12h14" /></svg>
          Add row
        </button>
      )}
      {single && <p className="ed-chartedit-hint">0-100 — the ring fills to your value.</p>}
    </div>,
    document.querySelector(".ed-root") ?? document.body,
  );
}

/** normalize any css color to #rrggbb for the color input */
function toHex(c: string): string {
  if (/^#[0-9a-f]{6}$/i.test(c)) return c;
  if (/^#[0-9a-f]{3}$/i.test(c)) {
    return "#" + c.slice(1).split("").map((ch) => ch + ch).join("");
  }
  return "#8b5cf6";
}
