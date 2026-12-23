import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";

const productMenu = [
  {
    title: "Design",
    links: [
      { label: "Social media", to: "/editor" },
      { label: "Presentations", to: "/editor" },
      { label: "Posters & print", to: "/editor" },
      { label: "Whiteboards", to: "/editor" },
      { label: "Moodboards", to: "/editor" },
    ],
  },
  {
    title: "Product work",
    links: [
      { label: "Wireframes", to: "/editor" },
      { label: "Diagrams", to: "/editor" },
      { label: "Brand boards", to: "/editor" },
      { label: "Storyboards", to: "/editor" },
    ],
  },
  {
    title: "Canvas",
    links: [
      { label: "Infinite canvas", href: "#features" },
      { label: "Adaptive grid", href: "#features" },
      { label: "Recipes & automation", href: "#workflow" },
      { label: "Local-first files", href: "#features" },
      { label: "Open exports", href: "#features" },
    ],
  },
];

const resources = [
  {
    label: "Changelog",
    href: "https://github.com/boussaid001/glybette/releases",
  },
  {
    label: "Docs",
    href: "https://github.com/boussaid001/glybette/blob/main/README.md",
  },
  { label: "Community", href: "https://github.com/boussaid001/glybette" },
  { label: "Help", href: "https://github.com/boussaid001/glybette/issues" },
  {
    label: "Forum",
    href: "https://github.com/boussaid001/glybette/discussions",
  },
  {
    label: "Contribute",
    href: "https://github.com/boussaid001/glybette/blob/main/CONTRIBUTING.md",
  },
  {
    label: "License",
    href: "https://github.com/boussaid001/glybette/blob/main/LICENSE",
  },
  { label: "Author", href: "https://boussaidmohamedamine.com/" },
];

const sections = [
  { label: "Surfaces", href: "#surfaces" },
  { label: "Workflow", href: "#workflow" },
  { label: "Pricing", href: "#pricing" },
  { label: "Principles", href: "#principles" },
];

function Chevron() {
  return (
    <svg width="11" height="11" viewBox="0 0 12 12" aria-hidden="true">
      <path
        d="M2.5 4.5 6 8l3.5-3.5"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.6"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

export function Nav() {
  const [scrolled, setScrolled] = useState(false);
  const [openMenu, setOpenMenu] = useState<"product" | "resources" | null>(
    null,
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const navRef = useRef<HTMLElement | null>(null);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!openMenu) return;

    const onPointerDown = (event: PointerEvent) => {
      if (!navRef.current?.contains(event.target as Node)) {
        setOpenMenu(null);
      }
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpenMenu(null);
    };

    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [openMenu]);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setMenuOpen(false);
    };
    document.addEventListener("keydown", onKeyDown);
    return () => document.removeEventListener("keydown", onKeyDown);
  }, [menuOpen]);

  const closeMenus = () => {
    setOpenMenu(null);
    setMenuOpen(false);
  };

  return (
    <header className={`lp-nav${scrolled ? " scrolled" : ""}`}>
      <div className="lp-nav-inner">
        <a
          className="lp-nav-logo"
          href="#top"
          aria-label="Glybette home"
          onClick={closeMenus}
        >
          <img src="/brand/glybette-symbol.png" alt="" width={30} height={30} />
          <span>Glybette</span>
        </a>

        <nav className="lp-nav-links" aria-label="Primary" ref={navRef}>
          <div className="lp-product-nav">
            <button
              type="button"
              className="lp-nav-link lp-menu-trigger"
              aria-expanded={openMenu === "product"}
              aria-controls="lp-product-menu"
              onClick={() =>
                setOpenMenu((open) => (open === "product" ? null : "product"))
              }
            >
              Product
              <Chevron />
            </button>
            <div
              className={`lp-mega-menu${openMenu === "product" ? " is-open" : ""}`}
              id="lp-product-menu"
            >
              {productMenu.map((column) => (
                <div className="lp-mega-col" key={column.title}>
                  <span>{column.title}</span>
                  {column.links.map((link) =>
                    "to" in link ? (
                      <Link
                        key={link.label}
                        to={link.to}
                        onClick={() => setOpenMenu(null)}
                      >
                        {link.label}
                      </Link>
                    ) : (
                      <a
                        key={link.label}
                        href={link.href}
                        onClick={() => setOpenMenu(null)}
                      >
                        {link.label}
                      </a>
                    ),
                  )}
                </div>
              ))}
            </div>
          </div>

          {sections.map((section) => (
            <a
              key={section.label}
              href={section.href}
              onClick={() => setOpenMenu(null)}
            >
              {section.label}
            </a>
          ))}

          <div className="lp-resources">
            <button
              type="button"
              className="lp-nav-link lp-menu-trigger"
              aria-expanded={openMenu === "resources"}
              aria-controls="lp-resources-menu"
              onClick={() =>
                setOpenMenu((open) =>
                  open === "resources" ? null : "resources",
                )
              }
            >
              Resources
              <Chevron />
            </button>
            <div
              className={`lp-resources-menu${openMenu === "resources" ? " is-open" : ""}`}
              id="lp-resources-menu"
            >
              {resources.map((resource) => (
                <a
                  key={resource.label}
                  href={resource.href}
                  target="_blank"
                  rel="noreferrer"
                  onClick={() => setOpenMenu(null)}
                >
                  {resource.label}
                </a>
              ))}
            </div>
          </div>
        </nav>

        <Link
          className="lp-btn lp-btn-primary lp-nav-cta"
          to="/editor"
          onClick={closeMenus}
        >
          Sign in
        </Link>
        <button
          type="button"
          className={`lp-menu-button${menuOpen ? " is-open" : ""}`}
          aria-label={
            menuOpen ? "Close navigation menu" : "Open navigation menu"
          }
          aria-expanded={menuOpen}
          aria-controls="lp-mobile-menu"
          onClick={() => setMenuOpen((open) => !open)}
        >
          <span />
          <span />
          <span />
        </button>
      </div>

      {menuOpen && (
        <>
          <div
            className="lp-menu-backdrop"
            onClick={() => setMenuOpen(false)}
            aria-hidden="true"
          />
          <aside
            className="lp-mobile-menu"
            id="lp-mobile-menu"
            aria-label="Site menu"
          >
            <nav aria-label="Mobile">
              <a href="#features" onClick={closeMenus}>
                Product
              </a>
              {sections.map((section) => (
                <a key={section.label} href={section.href} onClick={closeMenus}>
                  {section.label}
                </a>
              ))}
            </nav>
            <div className="lp-mobile-resources">
              <span>Resources</span>
              {resources.map((resource) => (
                <a
                  key={resource.label}
                  href={resource.href}
                  target="_blank"
                  rel="noreferrer"
                  onClick={closeMenus}
                >
                  {resource.label}
                </a>
              ))}
            </div>
            <Link
              className="lp-btn lp-btn-primary"
              to="/editor"
              onClick={closeMenus}
            >
              Sign in
            </Link>
          </aside>
        </>
      )}
    </header>
  );
}
