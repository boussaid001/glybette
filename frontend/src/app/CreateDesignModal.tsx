import { useEffect, useMemo, useRef, useState } from "react";
import { pic } from "./dashboard-data";

// Canva's "Create a design" sheet, Glybette-flavoured: category rail,
// live search, sectioned format cards. Rendered inside .ap-root → follows theme.

type Cat = { id: string; label: string; icon: string; hue: string };
const CATS: Cat[] = [
  { id: "you", label: "For you", icon: "spark", hue: "#8b5cf6" },
  { id: "slides", label: "Presentation", icon: "slides", hue: "#f97316" },
  { id: "social", label: "Social media", icon: "insta", hue: "#ec4899" },
  { id: "video", label: "Video", icon: "play", hue: "#ef4444" },
  { id: "poster", label: "Poster", icon: "poster", hue: "#f59e0b" },
  { id: "doc", label: "Doc", icon: "doc", hue: "#2563eb" },
  { id: "logo", label: "Logo", icon: "star", hue: "#a3c400" },
  { id: "photo", label: "Photo editor", icon: "photo", hue: "#14b8a6" },
  { id: "custom", label: "Custom size", icon: "custom", hue: "#94a3b8" },
];

// Polished gradient glyphs, one 24×24 viewBox each — Canva-style app icons.
function Glyph({ icon, hue, size = 22 }: { icon: string; hue: string; size?: number }) {
  const id = `g-${icon}-${hue.replace("#", "")}`;
  return (
    <svg viewBox="0 0 24 24" width={size} height={size} aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="1" y2="1">
          <stop offset="0%" stopColor={hue} />
          <stop offset="100%" stopColor={`color-mix(in srgb, ${hue} 55%, #7c3aed)`} />
        </linearGradient>
      </defs>
      <rect x="1.5" y="1.5" width="21" height="21" rx="5.5" fill={`url(#${id})`} />
      {icon === "spark" && <path d="m12 5.6 1.6 4.1 4.3.4-3.3 2.8 1 4.2-3.6-2.2-3.6 2.2 1-4.2-3.3-2.8 4.3-.4Z" fill="#fff" />}
      {icon === "slides" && (
        <>
          <rect x="5" y="6" width="14" height="9" rx="1.6" fill="#fff" />
          <rect x="7" y="8" width="5.5" height="1.4" rx=".7" fill={hue} />
          <rect x="7" y="10.4" width="7.5" height="1.1" rx=".55" fill={hue} opacity=".55" />
          <path d="M10.4 18h3.2M12 15v3" stroke="#fff" strokeWidth="1.3" strokeLinecap="round" />
        </>
      )}
      {icon === "insta" && (
        <>
          <rect x="5.5" y="5.5" width="13" height="13" rx="3.6" fill="none" stroke="#fff" strokeWidth="1.6" />
          <circle cx="12" cy="12" r="3.1" fill="none" stroke="#fff" strokeWidth="1.6" />
          <circle cx="16" cy="8" r="1.15" fill="#fff" />
        </>
      )}
      {icon === "play" && (
        <>
          <rect x="4" y="6" width="16" height="12" rx="3" fill="#fff" />
          <path d="M10.3 9.2v5.6l4.8-2.8Z" fill={hue} />
        </>
      )}
      {icon === "poster" && (
        <>
          <rect x="6" y="4" width="12" height="16" rx="1.8" fill="#fff" />
          <rect x="8" y="7" width="8" height="5" rx="1" fill={hue} opacity=".85" />
          <rect x="8" y="14" width="6" height="1.5" rx=".75" fill={hue} />
          <rect x="8" y="16.4" width="4.5" height="1.2" rx=".6" fill={hue} opacity=".55" />
        </>
      )}
      {icon === "doc" && (
        <>
          <path d="M7 4h7l3 3v13a1.5 1.5 0 0 1-1.5 1.5h-8.5A1.5 1.5 0 0 1 6 20V5.5A1.5 1.5 0 0 1 7.5 4Z" fill="#fff" />
          <rect x="8.4" y="9" width="7" height="1.4" rx=".7" fill={hue} />
          <rect x="8.4" y="12" width="7" height="1.2" rx=".6" fill={hue} opacity=".55" />
          <rect x="8.4" y="14.8" width="4.6" height="1.2" rx=".6" fill={hue} opacity=".55" />
        </>
      )}
      {icon === "star" && <path d="m12 4.5 2 4.9 5.2.5-3.9 3.4 1.1 5-4.4-2.7-4.4 2.7 1.1-5-3.9-3.4 5.2-.5Z" fill="#fff" />}
      {icon === "photo" && (
        <>
          <rect x="4" y="5" width="16" height="14" rx="2.4" fill="#fff" />
          <circle cx="9" cy="9.5" r="1.7" fill={hue} />
          <path d="m4.5 16.5 4.2-4.5 3 3.2 3.8-4 4 4.6v2.2a1.5 1.5 0 0 1-1.5 1.5H6a1.5 1.5 0 0 1-1.5-1.5Z" fill={hue} opacity=".8" />
        </>
      )}
      {icon === "custom" && <rect x="5" y="5" width="14" height="14" rx="3" fill="none" stroke="#fff" strokeWidth="1.7" strokeDasharray="3.4 2.8" />}
    </svg>
  );
}

type Item = { label: string; size: string; icon: string; cat: string; hue: string; img?: number };
const FREQ: Item[] = [
  { label: "Mobile video", size: "1080 × 1920", icon: "play", cat: "video", hue: "#8b5cf6" },
  { label: "Email", size: "600 × 400", icon: "doc", cat: "doc", hue: "#2563eb" },
  { label: "Social post", size: "1080 × 1080", icon: "insta", cat: "social", hue: "#ec4899" },
  { label: "Presentation", size: "1920 × 1080", icon: "slides", cat: "slides", hue: "#f97316" },
];
const POPULAR: Item[] = [
  { label: "Presentation (16:9)", size: "1920 × 1080", icon: "slides", cat: "slides", hue: "#f97316" },
  { label: "Document A4", size: "21 × 29.7 cm", icon: "doc", cat: "doc", hue: "#8b5cf6" },
  { label: "Resume A4", size: "21 × 29.7 cm", icon: "doc", cat: "doc", hue: "#2563eb" },
  { label: "Instagram post (4:5)", size: "1080 × 1350", icon: "insta", cat: "social", hue: "#ec4899" },
  { label: "Story", size: "1080 × 1920", icon: "insta", cat: "social", hue: "#f43f5e", img: 1047 },
  { label: "Flyer A4", size: "21 × 29.7 cm", icon: "poster", cat: "poster", hue: "#f59e0b" },
];
const DIFFERENT: Item[] = [
  { label: "Video scene", size: "1920 × 1080", icon: "play", cat: "video", hue: "#ef4444", img: 1019 },
  { label: "Whiteboard", size: "Infinite canvas", icon: "custom", cat: "custom", hue: "#0ea5e9" },
  { label: "Photo edit", size: "Any size", icon: "photo", cat: "photo", hue: "#14b8a6", img: 1015 },
  { label: "Logo mark", size: "500 × 500", icon: "star", cat: "logo", hue: "#a3c400" },
  { label: "Poster", size: "24 × 36 in", icon: "poster", cat: "poster", hue: "#f43f5e", img: 1041 },
];
const ALL = [...FREQ, ...POPULAR, ...DIFFERENT];

function Card({ item, onPick, i }: { item: Item; onPick: () => void; i: number }) {
  return (
    <button className="cd-card" type="button" onClick={onPick} style={{ "--i": i } as React.CSSProperties}>
      <span className="cd-card-art" aria-hidden="true">
        {item.img
          ? <img src={pic(item.img)} alt="" loading="lazy" referrerPolicy="no-referrer" />
          : <span className="cd-card-glyph"><Glyph icon={item.icon} hue={item.hue} size={46} /></span>}
      </span>
      <span className="cd-card-label">{item.label}</span>
      <span className="cd-card-size">{item.size}</span>
    </button>
  );
}

function Row({ title, items, onPick }: { title: string; items: Item[]; onPick: (i: Item) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [overflow, setOverflow] = useState(false);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const check = () => setOverflow(el.scrollWidth > el.clientWidth + 8);
    check();
    const ro = new ResizeObserver(check);
    ro.observe(el);
    return () => ro.disconnect();
  }, [items.length]);
  return (
    <section className="cd-section">
      <h3>{title}</h3>
      <div className="cd-rowwrap">
        <div className="cd-row" ref={ref}>
          {items.map((it, i) => <Card key={it.label} item={it} i={i} onPick={() => onPick(it)} />)}
        </div>
        {overflow && (
          <button className="cd-arrow" type="button" aria-label="Scroll right"
            onClick={() => ref.current?.scrollBy({ left: 430, behavior: "smooth" })}>
            <svg viewBox="0 0 16 16" width="14" height="14"><path d="M5.5 3 10.5 8l-5 5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
          </button>
        )}
      </div>
    </section>
  );
}

export default function CreateDesignModal({ onClose }: { onClose: () => void }) {
  const [q, setQ] = useState("");
  const [cat, setCat] = useState("you");
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    document.body.style.overflow = "hidden";
    const t = window.setTimeout(() => inputRef.current?.focus(), 60);
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && onClose();
    document.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = "";
      document.removeEventListener("keydown", onKey);
      window.clearTimeout(t);
    };
  }, [onClose]);

  const results = useMemo(() => {
    const needle = q.trim().toLowerCase();
    if (needle) return ALL.filter((i) => i.label.toLowerCase().includes(needle));
    if (cat === "you") return ALL;
    return ALL.filter((i) => i.cat === cat);
  }, [q, cat]);

  const pick = () => onClose();

  return (
    <div className="cd-overlay" role="presentation" onClick={onClose}>
      <div className="cd-modal" role="dialog" aria-modal="true" aria-label="Create a design"
        onClick={(e) => e.stopPropagation()}>
        <div className="cd-head">
          <h2>Create a design</h2>
          <button className="cd-close" type="button" aria-label="Close" onClick={onClose}>
            <svg viewBox="0 0 16 16" width="15" height="15"><path d="m3.5 3.5 9 9m0-9-9 9" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" /></svg>
          </button>
          <div className="cd-search">
            <svg viewBox="0 0 18 18" width="15" height="15" aria-hidden="true">
              <circle cx="8" cy="8" r="5.2" fill="none" stroke="currentColor" strokeWidth="1.5" />
              <path d="m12.2 12.2 3 3" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" />
            </svg>
            <input ref={inputRef} type="search" placeholder="What do you want to create?"
              value={q} onChange={(e) => setQ(e.target.value)} aria-label="Search design formats" />
          </div>
        </div>

        <div className="cd-body">
          <nav className="cd-cats" aria-label="Categories">
            {CATS.map((c) => (
              <button key={c.id} type="button"
                className={`cd-cat ${cat === c.id ? "is-active" : ""}`}
                onClick={() => { setCat(c.id); setQ(""); }}>
                <span className="cd-cat-ico" aria-hidden="true"><Glyph icon={c.icon} hue={c.hue} /></span>
                {c.label}
              </button>
            ))}
          </nav>

          <div className="cd-content">
            {q || cat !== "you" ? (
              <section className="cd-section">
                <h3>{q ? (results.length ? `Results for "${q}"` : `No formats for "${q}"`) : CATS.find((c) => c.id === cat)?.label}</h3>
                <div className="cd-grid">
                  {results.map((it, i) => <Card key={it.label} item={it} i={i} onPick={pick} />)}
                </div>
              </section>
            ) : (
              <>
                <Row title="Frequently used" items={FREQ} onPick={pick} />
                <Row title="Popular on Glybette" items={POPULAR} onPick={pick} />
                <Row title="Try something different" items={DIFFERENT} onPick={pick} />
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
