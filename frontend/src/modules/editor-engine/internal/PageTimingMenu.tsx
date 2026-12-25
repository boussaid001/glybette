import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { setPageDuration, setPageTransition } from "@core/document";
import type { SlidePage } from "@core/document";
import { useDocumentStore } from "./documentStore";

const TRANSITIONS = [
  { type: "none", label: "None" },
  { type: "fade", label: "Fade" },
  { type: "slide", label: "Slide" },
  { type: "zoom", label: "Zoom" },
  { type: "wipe", label: "Wipe" },
] as const;

/**
 * Per-page motion settings — the transition into this page and its
 * autoplay dwell time. Lives on the filmstrip tile's hover menu.
 */
export function PageTimingMenu({ page }: { page: SlidePage }) {
  const mutate = useDocumentStore((s) => s.mutate);
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const MENU_W = 190;
  const [pos, setPos] = useState<{ left: number; bottom: number } | null>(null);
  const toggle = () => {
    if (!open && ref.current) {
      // fixed-position popup clamped into the viewport — the filmstrip sits
      // under the side panels in the stacking order, so anchored absolute
      // menus get buried; portalling to body escapes that entirely
      const r = ref.current.getBoundingClientRect();
      setPos({
        left: Math.min(Math.max(8, r.right - MENU_W), window.innerWidth - MENU_W - 8),
        bottom: window.innerHeight - r.top + 8,
      });
    }
    setOpen((v) => !v);
  };

  useEffect(() => {
    if (!open) return;
    const close = (e: PointerEvent) => {
      const t = e.target as Node;
      if (!ref.current?.contains(t) && !menuRef.current?.contains(t)) setOpen(false);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, [open]);

  const current = page.transition?.type ?? "none";
  const dwell = page.durationMs ?? 5000;

  return (
    <div className="ed-timingwrap" ref={ref} onClick={(e) => e.stopPropagation()}>
      <button
        type="button"
        className={`ed-thumb-gear${current !== "none" || page.durationMs ? " ed-on" : ""}`}
        onClick={toggle}
        aria-label="Page transition and timing"
        title="Transition & timing"
      >
        <svg viewBox="0 0 14 14" width="11" height="11"><path d="M2 7h2.5l1.5-3 2 6 1.5-3H12" stroke="currentColor" strokeWidth="1.4" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
      </button>
      {open && pos && createPortal(
        <div className="ed-timingmenu ed-timingmenu-fixed" style={{ left: pos.left, bottom: pos.bottom }} role="menu" ref={menuRef}>
          <div className="ed-timingmenu-label">Transition</div>
          {TRANSITIONS.map((t) => (
            <button
              key={t.type}
              type="button"
              className={current === t.type ? "is-current" : ""}
              onClick={() =>
                mutate((d) =>
                  setPageTransition(
                    d,
                    page.id,
                    t.type === "none"
                      ? undefined
                      : { type: t.type, durationMs: page.transition?.durationMs ?? 600 },
                  ),
                )
              }
            >
              {t.label}
            </button>
          ))}
          <hr />
          <label className="ed-spacing-row">
            <span>Autoplay</span>
            <input
              type="range" min={2000} max={15000} step={500}
              value={dwell}
              onChange={(e) => mutate((d) => setPageDuration(d, page.id, Number(e.target.value)))}
              aria-label="Autoplay dwell time"
            />
            <em>{(dwell / 1000).toFixed(1)}s</em>
          </label>
        </div>,
        document.querySelector(".ed-root") ?? document.body,
      )}
    </div>
  );
}
