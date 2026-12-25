import { useEffect, useRef } from "react";

export type ContextMenuAction = {
  id: string;
  label: string;
  shortcut?: string;
  danger?: boolean;
  separator?: boolean;
  run: () => void;
};

/** Right-click menu — positioned at the cursor, keyboard navigable, closes anywhere. */
export function ContextMenu({
  x,
  y,
  actions,
  onClose,
}: {
  x: number;
  y: number;
  actions: ContextMenuAction[];
  onClose: () => void;
}) {
  const ref = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const close = (e: PointerEvent) => {
      if (!ref.current?.contains(e.target as Node)) onClose();
    };
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    document.addEventListener("pointerdown", close);
    document.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("pointerdown", close);
      document.removeEventListener("keydown", key);
    };
  }, [onClose]);

  // keep the menu inside the stage area
  const maxX = typeof window !== "undefined" ? window.innerWidth - 220 : x;
  const maxY = typeof window !== "undefined" ? window.innerHeight - actions.length * 34 - 30 : y;

  return (
    <div
      ref={ref}
      className="ed-contextmenu"
      style={{ left: Math.min(x, maxX), top: Math.min(y, maxY) }}
      role="menu"
    >
      {actions.map((a) =>
        a.separator ? (
          <hr key={a.id} />
        ) : (
          <button
            key={a.id}
            type="button"
            role="menuitem"
            className={a.danger ? "is-danger" : ""}
            onClick={() => {
              a.run();
              onClose();
            }}
          >
            <span>{a.label}</span>
            {a.shortcut && <kbd>{a.shortcut}</kbd>}
          </button>
        ),
      )}
    </div>
  );
}
