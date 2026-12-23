import { useEffect, useState } from "react";
import { Link } from "react-router-dom";

export function Nav() {
  const [scrolled, setScrolled] = useState(false);

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 24);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  return (
    <header className={`lp-nav${scrolled ? " scrolled" : ""}`}>
      <div className="lp-nav-inner">
        <a className="lp-nav-logo" href="#top" aria-label="Glybette home">
          <img src="/brand/glybette-symbol-monochrome-white.png" alt="" width={30} height={30} />
          Glybette
        </a>
        <nav className="lp-nav-links" aria-label="Primary">
          <a href="#features">Craft</a>
          <a href="#surfaces">Surfaces</a>
          <a href="#stories">Stories</a>
          <a href="#gallery">Gallery</a>
        </nav>
        <Link className="lp-btn lp-btn-lime lp-nav-cta" to="/editor">
          Open the editor
        </Link>
      </div>
    </header>
  );
}
