import { useMemo, useState } from "react";
import { ICON_NAMES, ICON_PATHS, ICON_TAGS } from "./icons";
import { CHART_PRESETS, LINE_VARIANTS, insertChart, insertIcon, insertLine, insertQr, insertTable } from "./elementInsert";

function IconsSection() {
  const [query, setQuery] = useState("");
  const matches = useMemo(() => {
    const q = query.trim().toLowerCase();
    if (!q) return ICON_NAMES.slice(0, 60);
    return ICON_NAMES.filter(
      (name) => name.includes(q) || (ICON_TAGS[name] ?? []).some((t) => t.includes(q)),
    ).slice(0, 60);
  }, [query]);

  return (
    <>
      <input
        className="ed-iconsearch"
        placeholder="Search 200+ icons"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        aria-label="Search icons"
      />
      <div className="ed-icons-grid">
        {matches.map((name) => (
          <button
            key={name}
            type="button"
            className="ed-icon-btn"
            onClick={() => insertIcon(name)}
            title={name.replace(/-/g, " ")}
            aria-label={`Insert ${name.replace(/-/g, " ")} icon`}
          >
            <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d={ICON_PATHS[name]} />
            </svg>
          </button>
        ))}
        {matches.length === 0 && <p className="ed-panel-hint">No icons match — try another word.</p>}
      </div>
    </>
  );
}

/**
 * The elements panel sections beyond shapes — lines, icons, tables,
 * charts, QR codes.
 */
export function ElementsExtras() {
  const [qrOpen, setQrOpen] = useState(false);
  const [qrValue, setQrValue] = useState("https://glybette.com");

  return (
    <>
      <div className="ed-panel-section">Lines</div>
      <div className="ed-shapes-grid">
        {LINE_VARIANTS.map((variant) => (
          <button
            key={variant.label}
            type="button"
            className="ed-shape-btn"
            onClick={() => insertLine(variant)}
            title={variant.label}
          >
            <svg viewBox="0 0 44 44" width="34" height="34" aria-hidden="true">
              <path d={variant.preview} stroke="#c8c8cf" strokeWidth="2.5" fill="none" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <span>{variant.label}</span>
          </button>
        ))}
      </div>

      <div className="ed-panel-section">Icons</div>
      <IconsSection />

      <div className="ed-panel-section">Tables &amp; data</div>
      <div className="ed-data-row">
        <button type="button" className="ed-data-btn" onClick={insertTable}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 5h18v14H3zM3 10h18M3 15h18M9 5v14M15 5v14" /></svg>
          Table
        </button>
        {CHART_PRESETS.map((preset, i) => (
          <button key={preset.type} type="button" className="ed-data-btn" onClick={() => insertChart(CHART_PRESETS[i]!)}>
            {preset.type === "bar" && <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 20V10M10 20V4M16 20v-8M22 20H2" /></svg>}
            {preset.type === "barh" && <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 5h14M3 12h9M3 19h16" /></svg>}
            {preset.type === "line" && <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m3 17 5-6 4 3 6-8 3 3" /></svg>}
            {preset.type === "area" && <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="m3 18 5-7 4 3 6-8 3 3v9z" /><path d="m3 18 5-7 4 3 6-8" /></svg>}
            {preset.type === "pie" && <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M12 3a9 9 0 1 0 9 9h-9z" /><path d="M14 2.5A9 9 0 0 1 21.5 10H14z" /></svg>}
            {preset.type === "donut" && <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="9" /><circle cx="12" cy="12" r="4" fill="currentColor" stroke="none" /></svg>}
            {preset.type === "progress" && <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><circle cx="12" cy="12" r="8" opacity=".3" /><path d="M12 4a8 8 0 0 1 8 8" strokeWidth="3" /></svg>}
            {preset.type === "gauge" && <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M4 15a8 8 0 0 1 16 0" opacity=".3" /><path d="M4 15a8 8 0 0 1 9-8" strokeWidth="3" /></svg>}
            {preset.type === "radar" && <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M12 3l7.8 5.7-3 9.1H7.2l-3-9.1z" /><path d="M12 7l4 3-1.6 5h-4.8L8 10z" fill="currentColor" opacity=".4" /></svg>}
            {preset.type === "funnel" && <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 4h18l-4 6H7zM8.5 12h7l-2.5 5h-2z" /><path d="M11.5 19h1v2h-1z" fill="currentColor" /></svg>}
            {preset.label.replace(" chart", "")}
          </button>
        ))}
        <button type="button" className="ed-data-btn" onClick={() => setQrOpen((v) => !v)}>
          <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" strokeWidth="1.7"><path d="M3 3h7v7H3zM14 3h7v7h-7zM3 14h7v7H3zM14 14h3v3h-3zM18 18h3v3h-3z" /></svg>
          QR code
        </button>
      </div>
      {qrOpen && (
        <div className="ed-qrrow">
          <input
            value={qrValue}
            onChange={(e) => setQrValue(e.target.value)}
            placeholder="https://your-link.com"
            aria-label="QR code content"
            onKeyDown={(e) => {
              if (e.key === "Enter" && qrValue.trim()) {
                insertQr(qrValue.trim());
                setQrOpen(false);
              }
            }}
          />
          <button
            type="button"
            className="ed-btn ed-btn-primary"
            disabled={!qrValue.trim()}
            onClick={() => {
              insertQr(qrValue.trim());
              setQrOpen(false);
            }}
          >
            Add
          </button>
        </div>
      )}
    </>
  );
}
