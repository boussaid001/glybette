import { useEffect, useMemo, useRef, useState } from "react";
import { ChipArt } from "./dashboard-art";

// Canva's "Create a design" sheet, Glybette-flavoured: category rail,
// search, sectioned format cards. Renders inside .ap-root so it follows theme.

type Cat = { id: string; label: string; hue: string };
const CATS: Cat[] = [
  { id: "you", label: "For you", hue: "#a78bfa" },
  { id: "slides", label: "Presentation", hue: "#f97316" },
  { id: "social", label: "Social media", hue: "#ec4899" },
  { id: "video", label: "Video", hue: "#8b5cf6" },
  { id: "poster", label: "Poster", hue: "#f59e0b" },
  { id: "doc", label: "Doc", hue: "#14b8a6" },
  { id: "logo", label: "Logo", hue: "#a3c400" },
  { id: "story", label: "Story", hue: "#38bdf8" },
  { id: "custom", label: "Custom size", hue: "#94a3b8" },
];

type Item = { label: string; size: string; scene: string; cat: string; hue: string };
const FREQ: Item[] = [
  { label: "Mobile video", size: "1080 × 1920", scene: "story", cat: "video", hue: "#8b5cf6" },
  { label: "Email", size: "600 × 400", scene: "doc", cat: "doc", hue: "#2563eb" },
  { label: "Social post", size: "1080 × 1080", scene: "post", cat: "social", hue: "#ec4899" },
];
const POPULAR: Item[] = [
  { label: "Presentation (16:9)", size: "1920 × 1080", scene: "slides", cat: "slides", hue: "#f97316" },
  { label: "Document A4", size: "21 × 29.7 cm", scene: "doc", cat: "doc", hue: "#8b5cf6" },
  { label: "Resume A4", size: "21 × 29.7 cm", scene: "doc", cat: "doc", hue: "#0ea5e9" },
  { label: "Instagram post (4:5)", size: "1080 × 1350", scene: "post", cat: "social", hue: "#ec4899" },
  { label: "Flyer A4", size: "21 × 29.7 cm", scene: "poster", cat: "poster", hue: "#f59e0b" },
  { label: "Poster 24×36", size: "24 × 36 in", scene: "poster", cat: "poster", hue: "#f43f5e" },
];
const DIFFERENT: Item[] = [
  { label: "Whiteboard", size: "Infinite", scene: "blank", cat: "custom", hue: "#0ea5e9" },
  { label: "Video scene", size: "1920 × 1080", scene: "video", cat: "video", hue: "#ef4444" },
  { label: "Story", size: "1080 × 1920", scene: "story", cat: "story", hue: "#38bdf8" },
  { label: "Logo mark", size: "500 × 500", scene: "logo", cat: "logo", hue: "#a3c400" },
  { label: "Business card", size: "8.5 × 5 cm", scene: "doc", cat: "doc", hue: "#14b8a6" },
];
const ALL = [...FREQ, ...POPULAR, ...DIFFERENT];

function Card({ item, onPick, i }: { item: Item; onPick: () => void; i: number }) {
  return (
    <button className="cd-card" type="button" onClick={onPick} style={{ "--i": i } as React.CSSProperties}>
      <span className="cd-card-art" aria-hidden="true">
        <span className="cd-card-chip" style={{ background: `color-mix(in srgb, ${item.hue} 88%, #fff)` }}>
          <svg viewBox="0 0 44 44" width="40" height="40">
            <ChipArt scene={item.scene} />
          </svg>
        </span>
      </span>
      <span className="cd-card-label">{item.label}</span>
      <span className="cd-card-size">{item.size}</span>
    </button>
  );
}

function Row({ title, items, onPick }: { title: string; items: Item[]; onPick: (i: Item) => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const scroll = (dir: number) => ref.current?.scrollBy({ left: dir * 420, behavior: "smooth" });
  return (
    <section className="cd-section">
      <h3>{title}</h3>
      <div className="cd-rowwrap">
        <div className="cd-row" ref={ref}>
          {items.map((it, i) => <Card key={it.label} item={it} i={i} onPick={() => onPick(it)} />)}
        </div>
        <button className="cd-arrow" type="button" aria-label="Scroll right" onClick={() => scroll(1)}>
          <svg viewBox="0 0 16 16" width="14" height="14"><path d="M5.5 3 10.5 8l-5 5" stroke="currentColor" strokeWidth="1.8" fill="none" strokeLinecap="round" strokeLinejoin="round" /></svg>
        </button>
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
      <div
        className="cd-modal"
        role="dialog"
        aria-modal="true"
        aria-label="Create a design"
        onClick={(e) => e.stopPropagation()}
      >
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
            <input
              ref={inputRef}
              type="search"
              placeholder="What do you want to create?"
              value={q}
              onChange={(e) => setQ(e.target.value)}
              aria-label="Search design formats"
            />
          </div>
        </div>

        <div className="cd-body">
          <nav className="cd-cats" aria-label="Categories">
            {CATS.map((c) => (
              <button
                key={c.id}
                type="button"
                className={`cd-cat ${cat === c.id ? "is-active" : ""}`}
                onClick={() => { setCat(c.id); setQ(""); }}
              >
                <span className="cd-cat-ico" style={{ color: c.hue }} aria-hidden="true">
                  <svg viewBox="0 0 16 16" width="14" height="14">
                    {c.id === "you"
                      ? <path d="m8 2.4 1.5 3.9 4.1.4-3.1 2.7.9 4L8 11.6 4.6 13.4l.9-4-3.1-2.7 4.1-.4Z" fill="currentColor" />
                      : c.id === "custom"
                      ? <rect x="3" y="3" width="10" height="10" rx="2" fill="none" stroke="currentColor" strokeWidth="1.4" strokeDasharray="2.6 2.2" />
                      : <rect x="2.4" y="2.4" width="11.2" height="11.2" rx="2.6" fill="currentColor" />}
                  </svg>
                </span>
                {c.label}
              </button>
            ))}
          </nav>

          <div className="cd-content">
            {q ? (
              <section className="cd-section">
                <h3>{results.length ? `Results for "${q}"` : `No formats for "${q}"`}</h3>
                <div className="cd-grid">
                  {results.map((it, i) => <Card key={it.label} item={it} i={i} onPick={pick} />)}
                </div>
              </section>
            ) : cat !== "you" ? (
              <section className="cd-section">
                <h3>{CATS.find((c) => c.id === cat)?.label}</h3>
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
