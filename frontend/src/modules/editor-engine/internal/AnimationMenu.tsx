import { useEffect, useRef, useState } from "react";
import type { Element as DocElement } from "@core/document";

type AnimationType = NonNullable<DocElement["animation"]>["type"];

const ANIMATIONS: { type: AnimationType | "none"; label: string }[] = [
  { type: "none", label: "No animation" },
  { type: "fade", label: "Fade in" },
  { type: "rise", label: "Rise" },
  { type: "pan", label: "Pan" },
  { type: "pop", label: "Pop" },
  { type: "zoom", label: "Zoom" },
  { type: "typewriter", label: "Typewriter" },
];

/**
 * Element entrance animation picker — type, duration, delay. Applies on
 * playback only; editing render is never affected.
 */
export function AnimationMenu({
  el,
  patch,
}: {
  el: DocElement;
  patch: (p: Partial<DocElement>) => void;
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

  const current = el.animation?.type ?? "none";
  const isText = el.type === "text";
  const visible = ANIMATIONS.filter((a) => a.type !== "typewriter" || isText);

  return (
    <div className="ed-tmenuwrap" ref={ref}>
      <button
        type="button"
        className={`ed-tbtn ed-tbtn-wide${current !== "none" ? " is-active" : ""}`}
        onClick={() => setOpen((v) => !v)}
        title="Animate"
        aria-label="Animate"
        aria-expanded={open}
      >
        Animate
      </button>
      {open && (
        <div className="ed-tmenu ed-animmenu" role="menu">
          {visible.map((a) => (
            <button
              key={a.type}
              type="button"
              className={current === a.type ? "is-current" : ""}
              onClick={() => {
                if (a.type === "none") {
                  patch({ animation: undefined } as unknown as Partial<DocElement>);
                } else {
                  patch({
                    animation: {
                      type: a.type,
                      durationMs: el.animation?.durationMs ?? 600,
                      delayMs: el.animation?.delayMs ?? 0,
                    },
                  } as Partial<DocElement>);
                }
              }}
            >
              {a.label}
            </button>
          ))}
          {current !== "none" && el.animation && (
            <>
              <hr />
              <label className="ed-spacing-row">
                <span>Duration</span>
                <input
                  type="range" min={200} max={2000} step={100}
                  value={el.animation.durationMs}
                  onChange={(e) =>
                    patch({
                      animation: { ...el.animation!, durationMs: Number(e.target.value) },
                    } as Partial<DocElement>)
                  }
                  aria-label="Animation duration"
                />
                <em>{el.animation.durationMs / 1000}s</em>
              </label>
              <label className="ed-spacing-row">
                <span>Delay</span>
                <input
                  type="range" min={0} max={3000} step={100}
                  value={el.animation.delayMs}
                  onChange={(e) =>
                    patch({
                      animation: { ...el.animation!, delayMs: Number(e.target.value) },
                    } as Partial<DocElement>)
                  }
                  aria-label="Animation delay"
                />
                <em>{el.animation.delayMs / 1000}s</em>
              </label>
            </>
          )}
        </div>
      )}
    </div>
  );
}
