import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { createDocument, listDocuments, listSharedWithMe, logout, meOrRefresh, refresh, type DocumentMeta, type SessionUser } from "./api";
import { createDocument as blankDocument, createPage, newId, serializeDocument, type PresentationDocument } from "@core/document";
import "./dashboard.css";
import { START_CARDS, TYPE_SCENE, pic, type Template } from "./dashboard-data";
import { ChipArt } from "./dashboard-art";
import CreateDesignModal from "./CreateDesignModal";

const TEMPLATES: Template[] = [
  { label: "Launch poster", tag: "Poster", tone: "ink", img: 1040, ratio: "tall", badge: "pro" },
  { label: "Studio deck", tag: "Slides", tone: "peach", img: 1080 },
  { label: "Drop announcement", tag: "Social", tone: "lilac", img: 1016 },
  { label: "Mono zine", tag: "Doc", tone: "mint", img: 1044, ratio: "tall" },
  { label: "Event flyer", tag: "Poster", tone: "butter", img: 435, ratio: "wide" },
  { label: "Brand kit", tag: "Identity", tone: "rose", img: 1060, badge: "pro" },
  { label: "Story loop", tag: "Story", tone: "sky", img: 1039, ratio: "tall", badge: "video" },
  { label: "Minimal card", tag: "Social", tone: "lime", img: 292 },
  { label: "Travel journal", tag: "Doc", tone: "mint", img: 1015, ratio: "tall" },
  { label: "Gig poster", tag: "Poster", tone: "rose", img: 1018, badge: "pro" },
  { label: "Product reel", tag: "Social", tone: "sky", img: 1019, badge: "video" },
  { label: "Pitch cover", tag: "Slides", tone: "butter", img: 1020, ratio: "wide" },
  { label: "Wilderness ad", tag: "Poster", tone: "ink", img: 1024, ratio: "tall" },
  { label: "Lookbook", tag: "Identity", tone: "lilac", img: 1025 },
  { label: "City story", tag: "Story", tone: "peach", img: 1027, ratio: "tall", badge: "video" },
  { label: "Invoice set", tag: "Doc", tone: "mint", img: 1035, ratio: "wide" },
  { label: "Summit deck", tag: "Slides", tone: "sky", img: 1036 },
  { label: "Menu board", tag: "Poster", tone: "butter", img: 1041, ratio: "tall" },
  { label: "Album art", tag: "Social", tone: "rose", img: 1043, badge: "pro" },
  { label: "Harbor edit", tag: "Story", tone: "sky", img: 1047, ratio: "tall", badge: "video" },
  { label: "Skyline flyer", tag: "Poster", tone: "lilac", img: 1050, ratio: "wide" },
  { label: "Field notes", tag: "Doc", tone: "peach", img: 1053 },
];

const NAV_ITEMS = [
  { id: "home", label: "Home" },
  { id: "designs", label: "Designs" },
  { id: "projects", label: "Projects" },
  { id: "brand", label: "Brand" },
] as const;

function RailGlyph({ id }: { id: string }) {
  switch (id) {
    case "home":
      return (
        <path
          d="M2.5 8 9 2.5 15.5 8v7a1 1 0 0 1-1 1h-3.5v-4.5h-4V16H3.5a1 1 0 0 1-1-1Z"
          fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"
        />
      );
    case "designs":
      return (
        <>
          <rect x="2.5" y="2.5" width="5.6" height="5.6" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <rect x="9.9" y="2.5" width="5.6" height="5.6" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <rect x="2.5" y="9.9" width="5.6" height="5.6" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
          <rect x="9.9" y="9.9" width="5.6" height="5.6" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
        </>
      );
    case "projects":
      return (
        <path
          d="M2.5 4.5a1 1 0 0 1 1-1H7l1.5 2h6a1 1 0 0 1 1 1V14a1 1 0 0 1-1 1h-11a1 1 0 0 1-1-1Z"
          fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"
        />
      );
    default:
      return (
        <path
          d="m9 2 1.8 4.4L15.5 8l-4.7 1.6L9 14l-1.8-4.4L2.5 8l4.7-1.6Z"
          fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round"
        />
      );
  }
}

// Protected home — Canva-style structure over the Glybette ink identity.
// The session lives in HttpOnly cookies; only the resolved profile is seen.
function TplCard({ t, i }: { t: Template; i: number }) {
  return (
    <button
      className={`ap-tpl ap-tone-${t.tone} ${t.ratio === "tall" ? "is-tall" : t.ratio === "wide" ? "is-wide" : ""}`}
      type="button"
      style={{ "--i": i } as React.CSSProperties}
    >
      {t.badge && (
        <span className={`ap-badge ap-badge-${t.badge}`}>
          {t.badge === "pro" ? "PRO" : "VIDEO"}
        </span>
      )}
      <span className="ap-tpl-cta" aria-hidden="true">Use template</span>
      <span className="ap-tpl-art" aria-hidden="true">
        <img src={pic(t.img)} alt="" loading="lazy" referrerPolicy="no-referrer" />
      </span>
      <span className="ap-tpl-meta">
        <b>{t.label}</b>
        <em>{t.tag}</em>
      </span>
    </button>
  );
}

const PAGE = 12;

function Avatar({ user, size }: { user: SessionUser; size?: "sm" | "lg" }) {
  const name = user.name || user.email.split("@").at(0) || "?";
  const initials = name.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();
  return (
    <span className={`ap-avatar ${size ? `ap-avatar-${size}` : ""}`} aria-hidden="true">
      {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : initials}
    </span>
  );
}

const PROMPT_IDEAS = [
  "Design a launch poster for my brand",
  "Create a story for a product drop",
  "Make a pitch deck that wins",
  "Sketch a logo mark for my studio",
];

function SearchField({
  placeholder,
  inputRef,
}: {
  placeholder: string;
  inputRef: React.RefObject<HTMLInputElement | null>;
}) {
  const [typed, setTyped] = useState("");
  useEffect(() => {
    if (placeholder !== "AI") return;
    let i = 0, dir = 1, idx = 0;
    const t = setInterval(() => {
      i += dir;
      const cur = PROMPT_IDEAS[idx] ?? "";
      const max = cur.length;
      if (i > max + 22) dir = -1;
      if (i < 0) {
        dir = 1;
        idx = (idx + 1) % PROMPT_IDEAS.length;
        i = 0;
      }
      setTyped(cur.slice(0, Math.max(0, Math.min(i, max))));
    }, 45);
    return () => clearInterval(t);
  }, [placeholder]);

  return (
    <input
      ref={inputRef}
      type="search"
      placeholder={
        placeholder === "AI"
          ? typed || "Search your designs and templates"
          : placeholder
      }
      aria-label="Search designs"
    />
  );
}

function timeAgo(iso: string): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return "";
  const mins = Math.max(0, Math.round((Date.now() - then) / 60000));
  if (mins < 1) return "Edited just now";
  if (mins < 60) return `Edited ${mins} min ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `Edited ${hours} h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `Edited ${days} d ago`;
  return new Date(iso).toLocaleDateString();
}

export default function DashboardPage() {
  const navigate = useNavigate();
  const [user, setUser] = useState<SessionUser | null>(null);
  const [checked, setChecked] = useState(false);
  const [tab, setTab] = useState<"home" | "templates">("home");
  const [fchip, setFchip] = useState<string | null>(null);
  const [visible, setVisible] = useState(PAGE);
  const [loading, setLoading] = useState(false);
  const sentinelRef = useRef<HTMLDivElement>(null);
  const pickChip = (key: string | null) => {
    setFchip(key);
    setTab("templates");
    if (key === null) document.querySelector(".ap-start")?.scrollIntoView({ behavior: "smooth" });
  };

  const filteredTpls = TEMPLATES.filter((t) =>
    fchip === "social" ? t.tag === "Social" || t.tag === "Story"
    : fchip === "video" ? t.badge === "video" || t.tag === "Story"
    : fchip === "ai" ? t.badge === "pro"
    : true
  );

  // Pinterest-style infinite feed: when the sentinel scrolls into view,
  // simulate a fetch and append the next page of cards.
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;
    const io = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting || loading) return;
      setVisible((v) => {
        if (v >= filteredTpls.length) return v;
        setLoading(true);
        window.setTimeout(() => {
          setVisible((cur) => Math.min(cur + 8, filteredTpls.length));
          setLoading(false);
        }, 420);
        return v;
      });
    }, { rootMargin: "400px" });
    io.observe(el);
    return () => io.disconnect();
  }, [loading, filteredTpls.length]);

  const [nav, setNav] = useState("home");
  const [accountOpen, setAccountOpen] = useState(false);
  const [createOpen, setCreateOpen] = useState(false);
  const [recents, setRecents] = useState<DocumentMeta[]>([]);
  const [sharedWithMe, setSharedWithMe] = useState<DocumentMeta[]>([]);
  const [creating, setCreating] = useState<string | null>(null);
  const [greeting] = useState(() => {
    const hour = new Date().getHours();
    return hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  });
  const [moreOpen, setMoreOpen] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light">(() => {
    const saved = localStorage.getItem("glybette-theme");
    if (saved === "dark" || saved === "light") return saved;
    return window.matchMedia("(prefers-color-scheme: light)").matches
      ? "light"
      : "dark";
  });
  const toggleTheme = () =>
    setTheme((t) => {
      const next = t === "dark" ? "light" : "dark";
      localStorage.setItem("glybette-theme", next);
      return next;
    });
  const moreRef = useRef<HTMLDivElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    let alive = true;
    meOrRefresh()
      .then((u) => {
        if (!alive) return;
        setUser(u);
        listDocuments()
          .then((docs) => alive && setRecents(docs))
          .catch(() => undefined);
        listSharedWithMe()
          .then((docs) => alive && setSharedWithMe(docs))
          .catch(() => undefined);
      })
      .catch(() => navigate("/signin", { replace: true }))
      .finally(() => alive && setChecked(true));
    return () => {
      alive = false;
    };
  }, [navigate]);

  // starter tiles create a real blank document, then jump into the editor
  const startDesign = (card: { label: string; w: number; h: number; cat: string }) => {
    if (creating) return;
    setCreating(card.label);
    const doc: PresentationDocument = {
      ...blankDocument(newId(), card.label),
      width: card.w,
      height: card.h,
      pages: [createPage()],
    };
    createDocument({
      title: card.label,
      type: card.cat,
      width: card.w,
      height: card.h,
      data: serializeDocument(doc),
    })
      .then((created) => navigate(`/editor/${created.id}`))
      .catch(() => setCreating(null));
  };

  useEffect(() => {
    if (!user) return;
    const timer = window.setInterval(() => {
      refresh().catch(() => {});
    }, 10 * 60 * 1000);
    return () => window.clearInterval(timer);
  }, [user]);

  useEffect(() => {
    document.title = "Glybette · Dashboard";
  }, []);

  // "/" focuses the search from anywhere — the pro-tool affordance.
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const el = document.activeElement;
      const typing = el instanceof HTMLInputElement || el instanceof HTMLTextAreaElement;
      if (e.key === "/" && !typing) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  // Close flyouts on outside click / Escape.
  useEffect(() => {
    if (!accountOpen && !moreOpen) return;
    const onDown = (e: MouseEvent) => {
      if (!(e.target as Element).closest("[data-account]")) {
        setAccountOpen(false);
      }
      if (moreRef.current && !moreRef.current.contains(e.target as Node)) {
        setMoreOpen(false);
      }
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setAccountOpen(false);
        setMoreOpen(false);
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [accountOpen, moreOpen]);

  if (!checked) {
    return (
      <div className="ap-root ap-loading" data-theme={theme} role="status" aria-label="Checking session">
        <div className="ap-loader">
          <span className="ap-loader-ring" aria-hidden="true">
            <img src="/brand/glybette-app-icon.png" alt="" width={44} height={44} />
          </span>
          <b>Glybette</b>
          <em>Preparing your canvas…</em>
        </div>
      </div>
    );
  }
  if (!user) return null;

  const onNav = (id: string) => {
    setNav(id);
    if (id === "designs" || id === "brand") {
      setTab("templates");
      window.scrollTo({ top: 0, behavior: "smooth" });
    } else if (id === "projects") {
      setTab("home");
      requestAnimationFrame(() =>
        document.querySelector(".ap-recent")?.scrollIntoView({ behavior: "smooth" })
      );
    } else {
      setTab("home");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const signOut = async () => {
    await logout().catch(() => {});
    navigate("/signin", { replace: true });
  };

  const displayName = user.name || user.email.split("@").at(0) || "there";
  const firstName = displayName.split(" ").at(0) ?? "";
  const initials = displayName.split(/\s+/).map((w) => w[0]).filter(Boolean).slice(0, 2).join("").toUpperCase();

  return (
    <div className="ap-root" data-theme={theme}>
      <aside className="ap-rail">
        <button className="ap-rail-logo" type="button" aria-label="Glybette home" onClick={() => onNav("home")}>
          <img
            src="/brand/glybette-app-icon.png"
            alt=""
            width={40}
            height={40}
          />
        </button>

        <button
          className="ap-rail-create"
          type="button"
          title="New design"
          onClick={() => setCreateOpen(true)}
        >
          <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
            <path d="M8 3v10M3 8h10" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
          </svg>
          <span>Create</span>
        </button>

        <nav className="ap-rail-nav" aria-label="Dashboard">
          {NAV_ITEMS.map((item) => (
            <button
              key={item.id}
              className={`ap-rail-item ${nav === item.id ? "is-active" : ""}`}
              type="button"
              aria-current={nav === item.id ? "page" : undefined}
              onClick={() => onNav(item.id)}
            >
              <svg viewBox="0 0 18 18" width="17" height="17" aria-hidden="true">
                <RailGlyph id={item.id} />
              </svg>
              <span>{item.label}</span>
            </button>
          ))}
          <div className="ap-rail-more" ref={moreRef}>
            <button
              className={`ap-rail-item ${moreOpen ? "is-active" : ""}`}
              type="button"
              onClick={() => setMoreOpen((v) => !v)}
              aria-expanded={moreOpen}
            >
              <svg viewBox="0 0 18 18" width="17" height="17" aria-hidden="true">
                <circle cx="4" cy="9" r="1.5" fill="currentColor" />
                <circle cx="9" cy="9" r="1.5" fill="currentColor" />
                <circle cx="14" cy="9" r="1.5" fill="currentColor" />
              </svg>
              <span>More</span>
            </button>
            {moreOpen && (
              <div className="ap-flyout ap-flyout-more" role="menu">
                <button type="button" role="menuitem">
                  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                    <path d="M3 4h10M6.5 4V3a1 1 0 0 1 1-1h1a1 1 0 0 1 1 1v1M5 4l.5 9.2a1 1 0 0 0 1 .8h3a1 1 0 0 0 1-.8L11 4" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                  </svg>
                  Trash
                </button>
                <button type="button" role="menuitem" aria-disabled="true" className="is-soon">
                  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                    <rect x="2.5" y="2.5" width="11" height="11" rx="2.4" fill="none" stroke="currentColor" strokeWidth="1.3" />
                    <path d="M2.5 6h11M5.5 6v8" stroke="currentColor" strokeWidth="1.3" />
                  </svg>
                  Apps &amp; plugins
                </button>
                <button type="button" role="menuitem" aria-disabled="true" className="is-soon">
                  <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                    <path d="M8 1.8a6.2 6.2 0 1 0 0 12.4 6.2 6.2 0 0 0 0-12.4ZM8 5.4v2.9l2 1.2" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                  </svg>
                  Activity
                </button>
              </div>
            )}
          </div>
        </nav>

        <div className="ap-rail-foot">
          <button className="ap-rail-item ap-bell is-soon" type="button" aria-label="Notifications" aria-disabled="true" title="Notifications — soon">
            <svg viewBox="0 0 18 18" width="17" height="17" aria-hidden="true">
              <path d="M9 3a4 4 0 0 0-4 4v2.6l-1.2 2.4h10.4L13 9.6V7a4 4 0 0 0-4-4ZM7.4 14.5a1.8 1.8 0 0 0 3.2 0" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
            </svg>
            <i className="ap-bell-dot" aria-hidden="true" />
            <span>Alerts</span>
          </button>
          <button
            className="ap-avatar"
            type="button"
            data-account
            onClick={() => setAccountOpen((v) => !v)}
            aria-expanded={accountOpen}
            aria-label={`Account — ${user.email}`}
          >
            {user.avatarUrl ? <img src={user.avatarUrl} alt="" /> : initials}
          </button>
        </div>
      </aside>

      <div className="ap-body">
        <div className="ap-aurora" aria-hidden="true" />
        <main className="ap-main">
          <section className="ap-hero">
            <p className="ap-hero-eyebrow" style={{ "--i": 0 } as React.CSSProperties}>
              {greeting}
            </p>
            <h1 className="ap-hero-title" style={{ "--i": 1 } as React.CSSProperties}>
              What will you create{firstName ? `, ${firstName}` : ""}?
            </h1>

            <div className="ap-tabs" role="tablist" style={{ "--i": 2 } as React.CSSProperties}>
              <button
                role="tab"
                aria-controls="ap-panel-home"
                id="ap-tab-home"
                aria-selected={tab === "home"}
                className={tab === "home" ? "is-active" : ""}
                type="button"
                onClick={() => setTab("home")}
              >
                Home
              </button>
              <button
                role="tab"
                aria-controls="ap-panel-templates"
                id="ap-tab-templates"
                aria-selected={tab === "templates"}
                className={tab === "templates" ? "is-active" : ""}
                type="button"
                onClick={() => setTab("templates")}
              >
                Templates
              </button>
            </div>

            <div className="ap-search" role="search" style={{ "--i": 3 } as React.CSSProperties}>
              <svg viewBox="0 0 18 18" width="15" height="15" aria-hidden="true" className="ap-spark">
                <path d="M9 1.5l1.7 4.6 4.6 1.7-4.6 1.7L9 14.1l-1.7-4.6-4.6-1.7 4.6-1.7L9 1.5Z" fill="currentColor" />
                <path d="M14.6 11.2l.8 2.1 2.1.8-2.1.8-.8 2.1-.8-2.1-2.1-.8 2.1-.8.8-2.1Z" fill="currentColor" opacity="0.6" />
              </svg>
              <SearchField
                inputRef={searchRef}
                placeholder={tab === "templates" ? "Search templates" : "AI"}
              />
              <kbd className="ap-kbd" aria-hidden="true">/</kbd>
              <button
                className="ap-search-go"
                type="button"
                aria-label="Create"
                onClick={() => setTab("templates")}
              >
                <svg viewBox="0 0 18 18" width="17" height="17" aria-hidden="true">
                  <path d="M3 9h11M10 4.5 14.5 9 10 13.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" fill="none" />
                </svg>
              </button>
            </div>

            <div className="ap-filters" aria-label="Quick filters" style={{ "--i": 4 } as React.CSSProperties}>
              <button type="button" className="ap-fchip" data-c="mint"
                onClick={() => pickChip(null)}>
                <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                  <circle cx="8" cy="5.4" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.4" />
                  <path d="M3.4 13.6c.8-2.6 2.6-4 4.6-4s3.8 1.4 4.6 4" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
                </svg>
                Personal
              </button>
              <button type="button" className={`ap-fchip ${fchip === "social" ? "is-active" : ""}`} data-c="coral"
                onClick={() => pickChip("social")}>
                <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                  <circle cx="12.2" cy="3.4" r="1.9" fill="none" stroke="currentColor" strokeWidth="1.3" />
                  <circle cx="3.8" cy="8" r="1.9" fill="none" stroke="currentColor" strokeWidth="1.3" />
                  <circle cx="12.2" cy="12.6" r="1.9" fill="none" stroke="currentColor" strokeWidth="1.3" />
                  <path d="M5.5 7.2l5-2.9M5.5 8.8l5 2.9" stroke="currentColor" strokeWidth="1.3" />
                </svg>
                Social
              </button>
              <button type="button" className={`ap-fchip ${fchip === "video" ? "is-active" : ""}`} data-c="sky"
                onClick={() => pickChip("video")}>
                <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                  <rect x="1.8" y="3.4" width="12.4" height="9.2" rx="2.2" fill="none" stroke="currentColor" strokeWidth="1.3" />
                  <path d="M6.8 6.2v3.6l3.2-1.8-3.2-1.8Z" fill="currentColor" />
                </svg>
                Video
              </button>
              <button type="button" className={`ap-fchip is-ai ${fchip === "ai" ? "is-active" : ""}`} data-c="lime"
                onClick={() => pickChip("ai")}>
                <svg viewBox="0 0 16 16" width="13" height="13" aria-hidden="true">
                  <path d="M8 1.6l1.5 4 4 1.5-4 1.5-1.5 4-1.5-4-4-1.5 4-1.5L8 1.6Z" fill="currentColor" />
                </svg>
                AI create
              </button>
            </div>
          </section>

          {tab === "home" ? (
            <div role="tabpanel" id="ap-panel-home" aria-labelledby="ap-tab-home">
              <section className="ap-start" aria-label="Start a new design">
                <h2 className="ap-section-title" style={{ "--i": 5 } as React.CSSProperties}>
                  Start something new
                </h2>
                <div className="ap-types">
                  {START_CARDS.map((card, i) => (
                    <button
                      key={card.label}
                      className="ap-type"
                      type="button"
                      onClick={() => startDesign(card)}
                      disabled={creating !== null}
                      style={{ "--i": 6 + i } as React.CSSProperties}
                    >
                      <span className={`ap-type-tile ap-tone-${card.tone}`} aria-hidden="true">
                        <svg viewBox="0 0 44 44" width="46" height="46">
                          <ChipArt scene={card.scene} />
                        </svg>
                      </span>
                      <span className="ap-type-label">
                        <b>{card.label}</b>
                        <em>{creating === card.label ? "Creating…" : card.size}</em>
                      </span>
                    </button>
                  ))}
                  <button
                    className="ap-type"
                    type="button"
                    onClick={() => setCreateOpen(true)}
                    style={{ "--i": 6 + START_CARDS.length } as React.CSSProperties}
                  >
                    <span className="ap-type-tile ap-type-custom" aria-hidden="true">
                      <svg viewBox="0 0 24 24" width="22" height="22">
                        <path d="M12 5v14M5 12h14" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" />
                      </svg>
                    </span>
                    <span className="ap-type-label">
                      <b>Custom size</b>
                      <em>Any format</em>
                    </span>
                  </button>
                </div>
              </section>

              <section className="ap-recent">
                <div className="ap-recent-head">
                  <h2>Recent designs</h2>
                </div>
                <div className="ap-recent-grid">
                  <button className="ap-recent-new" type="button" onClick={() => setCreateOpen(true)}>
                    <svg viewBox="0 0 16 16" width="18" height="18" aria-hidden="true">
                      <path d="M8 3.5v9M3.5 8h9" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" />
                    </svg>
                    <span>New design</span>
                  </button>
                  {recents.map((d) => (
                    <button
                      key={d.id}
                      className="ap-recent-tpl ap-recent-doc"
                      type="button"
                      onClick={() => navigate(`/editor/${d.id}`)}
                    >
                      <span className="ap-recent-tpl-art ap-recent-docart" aria-hidden="true">
                        <svg viewBox="0 0 44 44" width="46" height="46">
                          <ChipArt scene={TYPE_SCENE[d.type] ?? "blank"} />
                        </svg>
                      </span>
                      <span className="ap-recent-tpl-meta">
                        <b>{d.title}</b>
                        <em>{timeAgo(d.updatedAt)}</em>
                      </span>
                    </button>
                  ))}
                  {recents.length === 0 && TEMPLATES.slice(0, 3).map((t) => (
                    <button
                      key={t.label}
                      className={`ap-recent-tpl ap-tone-${t.tone}`}
                      type="button"
                      onClick={() => setTab("templates")}
                    >
                      <span className="ap-recent-tpl-art" aria-hidden="true">
                        <img src={pic(t.img)} alt="" loading="lazy" referrerPolicy="no-referrer" />
                      </span>
                      <span className="ap-recent-tpl-meta">
                        <b>{t.label}</b>
                        <em>Template</em>
                      </span>
                    </button>
                  ))}
                </div>
                {recents.length === 0 && (
                  <p className="ap-recent-sub">
                    Your canvases land here — start from a template to fill this space.
                  </p>
                )}
              </section>

              {sharedWithMe.length > 0 && (
                <section className="ap-recent">
                  <div className="ap-recent-head">
                    <h2>Shared with me</h2>
                  </div>
                  <div className="ap-recent-grid">
                    {sharedWithMe.map((d) => (
                      <button
                        key={d.id}
                        className="ap-recent-tpl ap-recent-doc"
                        type="button"
                        onClick={() => navigate(`/editor/${d.id}`)}
                      >
                        <span className="ap-recent-tpl-art ap-recent-docart" aria-hidden="true">
                          <svg viewBox="0 0 44 44" width="46" height="46">
                            <ChipArt scene={TYPE_SCENE[d.type] ?? "blank"} />
                          </svg>
                        </span>
                        <span className="ap-recent-tpl-meta">
                          <b>{d.title}</b>
                          <em>{timeAgo(d.updatedAt)} · shared</em>
                        </span>
                      </button>
                    ))}
                  </div>
                </section>
              )}

              <section className="ap-try" aria-label="Suggested templates">
                <h2 className="ap-section-title" style={{ "--i": 16 } as React.CSSProperties}>
                  You might want to try
                </h2>
                <div className="ap-masonry" style={{ "--i": 17 } as React.CSSProperties}>
                  {filteredTpls.slice(0, visible).map((t, i) => (
                    <TplCard key={t.label} t={t} i={i} />
                  ))}
                  {loading && Array.from({ length: 4 }, (_, i) => (
                    <span key={`sk-${i}`} className={`ap-tpl ap-skel ${i % 3 === 0 ? "is-tall" : i % 3 === 1 ? "is-wide" : ""}`} aria-hidden="true" />
                  ))}
                </div>
                <div ref={sentinelRef} className="ap-sentinel" aria-hidden="true" />
              </section>
            </div>
          ) : (
            <section className="ap-gallery" aria-label="Template gallery" role="tabpanel" id="ap-panel-templates" aria-labelledby="ap-tab-templates">
              <div className="ap-masonry">
                {filteredTpls.slice(0, visible).map((t, i) => (
                  <TplCard key={t.label} t={t} i={i} />
                ))}
                {loading && Array.from({ length: 4 }, (_, i) => (
                  <span key={`sk-${i}`} className={`ap-tpl ap-skel ${i % 3 === 0 ? "is-tall" : i % 3 === 1 ? "is-wide" : ""}`} aria-hidden="true" />
                ))}
              </div>
              <div ref={sentinelRef} className="ap-sentinel" aria-hidden="true" />
            </section>
          )}
        </main>

        <nav className="ap-mobilebar" aria-label="Mobile navigation">
          <button
            className="ap-mbar-item is-active"
            type="button"
            onClick={() => onNav("home")}
          >
            <svg viewBox="0 0 18 18" width="19" height="19" aria-hidden="true">
              <path d="M2.5 8 9 2.5 15.5 8v7a1 1 0 0 1-1 1h-3.5v-4.5h-4V16H3.5a1 1 0 0 1-1-1Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
            </svg>
            <span>Home</span>
          </button>
          <button className="ap-mbar-item" type="button" onClick={() => onNav("designs")}>
            <svg viewBox="0 0 18 18" width="19" height="19" aria-hidden="true">
              <rect x="2.5" y="2.5" width="5.6" height="5.6" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <rect x="9.9" y="2.5" width="5.6" height="5.6" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <rect x="2.5" y="9.9" width="5.6" height="5.6" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
              <rect x="9.9" y="9.9" width="5.6" height="5.6" rx="1.4" fill="none" stroke="currentColor" strokeWidth="1.4" />
            </svg>
            <span>Designs</span>
          </button>
          <button
            className="ap-mbar-item ap-mbar-create"
            type="button"
            aria-label="Create"
            onClick={() => setCreateOpen(true)}
          >
            <svg viewBox="0 0 18 18" width="20" height="20" aria-hidden="true">
              <path d="M9 3.5v11M3.5 9h11" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
            </svg>
          </button>
          <button
            className="ap-mbar-item"
            type="button"
            data-account
            onClick={() => setAccountOpen((v) => !v)}
            aria-expanded={accountOpen}
            aria-label="Account"
          >
            <Avatar user={user} size="sm" />
            <span>Account</span>
          </button>
        </nav>
      </div>

      {createOpen && <CreateDesignModal onClose={() => setCreateOpen(false)} />}

      <div data-account>{accountOpen && (
            <div className="ap-flyout ap-flyout-account" role="menu">
              <div className="ap-flyout-head">
                <Avatar user={user} size="lg" />
                <div>
                  <b>{displayName}</b>
                  <em>{user.email}</em>
                </div>
              </div>
              <button type="button" role="menuitem">
                <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                  <circle cx="8" cy="5.4" r="2.6" fill="none" stroke="currentColor" strokeWidth="1.3" />
                  <path d="M2.8 13.8a5.4 5.4 0 0 1 10.4 0" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                </svg>
                Your account
              </button>
              <button type="button" role="menuitem">
                <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                  <path d="M8 5.8a2.2 2.2 0 1 0 0 4.4 2.2 2.2 0 0 0 0-4.4ZM8 1.8v1.4M8 12.8v1.4M1.8 8h1.4M12.8 8h1.4M3.6 3.6l1 1M11.4 11.4l1 1M12.4 3.6l-1 1M4.6 11.4l-1 1" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" />
                </svg>
                Settings
              </button>
              <button type="button" role="menuitem" onClick={toggleTheme}>
                <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                  <path d="M8 2a6 6 0 1 0 0 12A6 6 0 0 0 8 2Zm0 0v12" fill="none" stroke="currentColor" strokeWidth="1.3" />
                  <path d="M8 2a6 6 0 0 1 0 12Z" fill="currentColor" opacity=".8" />
                </svg>
                {theme === "dark" ? "Light theme" : "Dark theme"}
              </button>
              <div className="ap-flyout-sep" />
              <button type="button" role="menuitem" className="is-danger" onClick={signOut}>
                <svg viewBox="0 0 16 16" width="15" height="15" aria-hidden="true">
                  <path d="M10 4.8V3.6a1 1 0 0 0-1-1H3.6a1 1 0 0 0-1 1v8.8a1 1 0 0 0 1 1H9a1 1 0 0 0 1-1v-1.2M6.4 8h7M13.4 8l-2-2m2 2-2 2" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Sign out
              </button>
            </div>
      )}</div>
    </div>
  );
}
