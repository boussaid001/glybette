import { useEffect, useRef, useState } from "react";

/**
 * Share dialog — toggles the public view link and hands out the URL.
 * The API is injected so the module stays composition-root-free.
 */
export function ShareDialog({
  shareToken,
  onToggle,
  onClose,
}: {
  shareToken: string | null;
  onToggle: (enable: boolean) => Promise<string>;
  onClose: () => void;
}) {
  const [token, setToken] = useState(shareToken);
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const copyTimer = useRef<number>(0);

  useEffect(() => () => window.clearTimeout(copyTimer.current), []);

  const url = token ? `${window.location.origin}/shared/${token}` : "";

  const toggle = async (enable: boolean) => {
    setBusy(true);
    try {
      const next = await onToggle(enable);
      setToken(next || null);
    } finally {
      setBusy(false);
    }
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      window.clearTimeout(copyTimer.current);
      copyTimer.current = window.setTimeout(() => setCopied(false), 1600);
    } catch {
      /* clipboard blocked — the URL is selectable in the field anyway */
    }
  };

  return (
    <div className="ed-modal-veil" onClick={onClose} role="presentation">
      <div className="ed-share" role="dialog" aria-label="Share this design" onClick={(e) => e.stopPropagation()}>
        <div className="ed-share-head">
          <h2>Share this design</h2>
          <button type="button" className="ed-iconbtn" onClick={onClose} aria-label="Close">
            <svg viewBox="0 0 12 12" width="12" height="12"><path d="m2 2 8 8M10 2l-8 8" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" /></svg>
          </button>
        </div>

        <div className="ed-share-row">
          <div className="ed-share-rowtext">
            <strong>Public view link</strong>
            <span>Anyone with the link can view — no account needed</span>
          </div>
          <button
            type="button"
            className={`ed-switch${token ? " ed-switch-on" : ""}`}
            onClick={() => void toggle(!token)}
            disabled={busy}
            role="switch"
            aria-checked={!!token}
            aria-label="Enable public link"
          >
            <span className="ed-switch-knob" />
          </button>
        </div>

        {token && (
          <div className="ed-share-linkrow">
            <input className="ed-share-url" readOnly value={url} onFocus={(e) => e.target.select()} aria-label="Share link" />
            <button type="button" className="ed-btn ed-btn-primary" onClick={() => void copy()}>
              {copied ? "Copied ✓" : "Copy link"}
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
