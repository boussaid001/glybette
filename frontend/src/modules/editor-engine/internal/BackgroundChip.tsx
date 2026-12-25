import { useEffect, useRef, useState } from "react";
import { setPageBackground, setPageGradient } from "@core/document";
import { useDocumentStore } from "./documentStore";
import { useCameraStore } from "./cameraStore";

const SOLIDS = ["#ffffff", "#f8f5ee", "#17171c", "#0e2a47", "#c3f26a", "#ff6b57", "#ffd15c", "#8b5cf6", "#6ec5ff", "#f6c6d9"];

const GRADIENTS: { from: string; to: string; angle: number; label: string }[] = [
  { from: "#6ec5ff", to: "#8b5cf6", angle: 135, label: "Sky violet" },
  { from: "#ffd15c", to: "#ff6b57", angle: 135, label: "Sunset" },
  { from: "#c3f26a", to: "#3ec98f", angle: 135, label: "Lime mint" },
  { from: "#f6c6d9", to: "#8b5cf6", angle: 135, label: "Rose bloom" },
  { from: "#0e2a47", to: "#17171c", angle: 160, label: "Midnight" },
  { from: "#ffe9c9", to: "#f6c6d9", angle: 135, label: "Peach" },
  { from: "#a8e6ff", to: "#ffffff", angle: 180, label: "Ice" },
  { from: "#ff9a8b", to: "#ff6a88", angle: 135, label: "Coral" },
];

/**
 * Canva's page-background control — a small chip that appears at the top
 * of the stage when nothing is selected, opening solid + gradient fills.
 */
export function BackgroundChip() {
  const doc = useDocumentStore((s) => s.doc);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const selectedIds = useDocumentStore((s) => s.selectedIds);
  const mutate = useDocumentStore((s) => s.mutate);
  const camera = useCameraStore((s) => s.camera);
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

  if (!doc || !activePageId || selectedIds.length > 0) return null;
  const page = doc.pages.find((p) => p.id === activePageId);
  if (!page) return null;

  // anchor to the artboard's top-left corner in screen space
  const boardLeft = camera.viewportWidth / 2 - (doc.width / 2) * camera.zoom;
  const boardTop = camera.viewportHeight / 2 - (doc.height / 2) * camera.zoom;

  const swatch = page.backgroundGradient
    ? `linear-gradient(135deg, ${page.backgroundGradient.from}, ${page.backgroundGradient.to})`
    : page.background;

  const pickSolid = (color: string) => {
    mutate((d) => setPageGradient(setPageBackground(d, activePageId, color), activePageId, undefined));
  };
  const pickGradient = (g: { from: string; to: string; angle: number }) => {
    mutate((d) => setPageGradient(d, activePageId, g));
  };

  return (
    <div
      ref={ref}
      className="ed-bgchip"
      style={{ left: Math.max(12, boardLeft + 12), top: Math.max(8, boardTop - 52) }}
    >
      <button
        type="button"
        className="ed-bgchip-btn"
        onClick={() => setOpen((v) => !v)}
        aria-expanded={open}
        aria-label="Page background"
      >
        <span className="ed-bgchip-swatch" style={{ background: swatch }} />
        Background
      </button>
      {open && (
        <div className="ed-bgmenu" role="menu" aria-label="Background options">
          <div className="ed-bgmenu-label">Colors</div>
          <div className="ed-bgmenu-row">
            {SOLIDS.map((color) => (
              <button
                key={color}
                type="button"
                className={`ed-bgswatch${!page.backgroundGradient && page.background === color ? " is-current" : ""}`}
                style={{ background: color }}
                onClick={() => pickSolid(color)}
                aria-label={`Solid ${color}`}
              />
            ))}
          </div>
          <div className="ed-bgmenu-label">Gradients</div>
          <div className="ed-bgmenu-row">
            {GRADIENTS.map((g) => (
              <button
                key={g.label}
                type="button"
                className={`ed-bgswatch${page.backgroundGradient?.from === g.from && page.backgroundGradient?.to === g.to ? " is-current" : ""}`}
                style={{ background: `linear-gradient(135deg, ${g.from}, ${g.to})` }}
                onClick={() => pickGradient(g)}
                aria-label={g.label}
                title={g.label}
              />
            ))}
          </div>
          {page.backgroundGradient && (
            <label className="ed-bgmenu-angle">
              Angle
              <input
                type="range" min={0} max={360} step={15}
                value={page.backgroundGradient.angle}
                onChange={(e) =>
                  mutate((d) =>
                    setPageGradient(d, activePageId, {
                      ...page.backgroundGradient!,
                      angle: Number(e.target.value),
                    }),
                  )
                }
                aria-label="Gradient angle"
              />
              <em>{page.backgroundGradient.angle}°</em>
            </label>
          )}
        </div>
      )}
    </div>
  );
}
