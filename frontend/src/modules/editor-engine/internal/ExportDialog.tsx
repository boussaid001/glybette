import { useState } from "react";

export type ExportOptions = {
  format: "png" | "jpg" | "pdf" | "pptx" | "svg" | "video";
  pages: "current" | "all";
  scale: 1 | 2 | 3;
  quality: number;
  transparent: boolean;
};

const FORMATS: readonly { id: ExportOptions["format"]; label: string; hint: string }[] = [
  { id: "png", label: "PNG", hint: "Raster image per page" },
  { id: "jpg", label: "JPG", hint: "Smaller raster, tunable quality" },
  { id: "pdf", label: "PDF", hint: "Print-ready document" },
  { id: "pptx", label: "PPTX", hint: "Editable in PowerPoint" },
  { id: "svg", label: "SVG", hint: "Vector, current page" },
  { id: "video", label: "Video", hint: "WebM playback recording" },
];

/**
 * The export dialog — Canva's download flow. Format tabs with per-format
 * options (scale, quality, transparency, page range) and one primary action.
 */
export function ExportDialog({
  pageCount,
  onExport,
  onPrint,
  onClose,
}: {
  pageCount: number;
  onExport: (opts: ExportOptions) => void;
  onPrint: () => void;
  onClose: () => void;
}) {
  const [format, setFormat] = useState<ExportOptions["format"]>("png");
  const [pages, setPages] = useState<ExportOptions["pages"]>("current");
  const [scale, setScale] = useState<ExportOptions["scale"]>(2);
  const [quality, setQuality] = useState(0.85);
  const [transparent, setTransparent] = useState(false);

  const raster = format === "png" || format === "jpg";
  const multiPage = format === "pdf" || format === "pptx" || format === "video";
  const singlePage = format === "svg";

  return (
    <div className="ed-overlay" onClick={onClose} role="presentation">
      <div className="ed-exportdialog" onClick={(e) => e.stopPropagation()} role="dialog" aria-label="Export">
        <div className="ed-exportdialog-head">
          <h3>Export</h3>
          <button type="button" className="ed-iconbtn" onClick={onClose} aria-label="Close">×</button>
        </div>
        <div className="ed-exportformats" role="tablist">
          {FORMATS.map((f) => (
            <button
              key={f.id}
              type="button"
              role="tab"
              aria-selected={format === f.id}
              className={format === f.id ? "is-active" : ""}
              onClick={() => {
                setFormat(f.id);
                if (singlePage || f.id === "svg") setPages("current");
              }}
              title={f.hint}
            >
              {f.label}
            </button>
          ))}
        </div>

        {!singlePage && (
          <div className="ed-exportrow">
            <span>Pages</span>
            <div className="ed-segmented">
              <button type="button" className={pages === "current" ? "is-active" : ""} onClick={() => setPages("current")}>
                Current
              </button>
              <button
                type="button"
                className={pages === "all" ? "is-active" : ""}
                onClick={() => setPages("all")}
                disabled={!multiPage && pageCount < 2}
                title={!multiPage && pageCount < 2 ? "Only one page" : undefined}
              >
                All ({pageCount})
              </button>
            </div>
          </div>
        )}

        {raster && (
          <div className="ed-exportrow">
            <span>Size</span>
            <div className="ed-segmented">
              {([1, 2, 3] as const).map((s) => (
                <button key={s} type="button" className={scale === s ? "is-active" : ""} onClick={() => setScale(s)}>
                  {s}×
                </button>
              ))}
            </div>
          </div>
        )}

        {format === "jpg" && (
          <div className="ed-exportrow">
            <span>Quality</span>
            <input
              type="range" min={0.4} max={1} step={0.05} value={quality}
              onChange={(e) => setQuality(Number(e.target.value))}
              aria-label="JPEG quality"
            />
            <em>{Math.round(quality * 100)}%</em>
          </div>
        )}

        {format === "png" && (
          <label className="ed-exportrow ed-checkrow">
            <input type="checkbox" checked={transparent} onChange={(e) => setTransparent(e.target.checked)} />
            <span>Transparent background</span>
          </label>
        )}

        {format === "pptx" && (
          <p className="ed-exportnote">Text, shapes and images stay editable. Charts and tables export as images.</p>
        )}
        {format === "svg" && (
          <p className="ed-exportnote">Vector export — charts and tables are not vectorizable and will be skipped.</p>
        )}
        {format === "video" && (
          <p className="ed-exportnote">Records each page with its entrance animations in real time.</p>
        )}

        <div className="ed-exportdialog-foot">
          <button type="button" className="ed-btnghost" onClick={() => { onPrint(); onClose(); }}>
            Print…
          </button>
          <button
            type="button"
            className="ed-btnprimary"
            onClick={() => onExport({ format, pages: singlePage ? "current" : pages, scale, quality, transparent })}
          >
            Download
          </button>
        </div>
      </div>
    </div>
  );
}
