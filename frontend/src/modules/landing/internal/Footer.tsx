export function Footer() {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <div className="lp-footer-grid">
          <div className="lp-footer-brand">
            <img src="/brand/glybette-logo-horizontal.png" alt="Glybette" className="lp-footer-logo" />
            <p>
              A fast, free-form design editor — built offline-first,
              open by design.
            </p>
            <span className="lp-footer-dl-label">Get the desktop app</span>
            <div className="lp-footer-dl">
              <span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M3 5.5 10.5 4.4v7.1H3zM11.6 4.2 21 3v8.5h-9.4zM3 12.4h7.5v7.1L3 18.4zM11.6 12.4H21V21l-9.4-1.3z"/></svg>
                Windows
              </span>
              <span>
                <svg width="13" height="13" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2c-2.5 0-4.2 2.2-4.2 4.8 0 .8.1 1.5.3 2.2-1.2.7-2.1 2-2.1 3.7 0 .6.1 1.1.3 1.6-.7.5-1.3 1.2-1.3 2.2 0 1.5 1.2 2.5 2.7 2.5.4 0 .8-.1 1.1-.2.7 1 1.9 1.7 3.2 1.7s2.5-.7 3.2-1.7c.3.1.7.2 1.1.2 1.5 0 2.7-1 2.7-2.5 0-1-.6-1.7-1.3-2.2.2-.5.3-1 .3-1.6 0-1.7-.9-3-2.1-3.7.2-.7.3-1.4.3-2.2C16.2 4.2 14.5 2 12 2z"/></svg>
                Linux
              </span>
            </div>
          </div>

          <nav aria-label="Product">
            <h4>Product</h4>
            <ul>
              <li><a href="#features">The craft</a></li>
              <li><a href="#surfaces">Web &amp; desktop</a></li>
              <li><a href="#stories">Stories</a></li>
              <li><a href="#gallery">Gallery</a></li>
              <li><a href="#connect">Open formats</a></li>
              <li><a href="/editor">Open the editor</a></li>
            </ul>
          </nav>

          <nav aria-label="Company">
            <h4>Company</h4>
            <ul>
              <li><a href="https://glybette.com" target="_blank" rel="noreferrer">glybette.com</a></li>
              <li><a href="https://boussaidmohamedamine.com/" target="_blank" rel="noreferrer">About the author</a></li>
              <li><a href="mailto:contact@glybette.com">Contact</a></li>
              <li><a href="https://github.com/boussaid001/glybette" target="_blank" rel="noreferrer">GitHub</a></li>
              <li><a href="https://github.com/boussaid001" target="_blank" rel="noreferrer">@boussaid001</a></li>
            </ul>
          </nav>

          <nav aria-label="Resources">
            <h4>Resources</h4>
            <ul>
              <li><a href="https://github.com/boussaid001/glybette/blob/main/CONTRIBUTING.md" target="_blank" rel="noreferrer">Contribute</a></li>
              <li><a href="https://github.com/boussaid001/glybette/blob/main/README.md" target="_blank" rel="noreferrer">Documentation</a></li>
              <li><a href="https://github.com/boussaid001/glybette/issues" target="_blank" rel="noreferrer">Report an issue</a></li>
              <li><a href="https://github.com/boussaid001/glybette/releases" target="_blank" rel="noreferrer">Releases</a></li>
            </ul>
          </nav>

          <nav aria-label="Legal">
            <h4>Legal</h4>
            <ul>
              <li><a href="https://creativecommons.org/licenses/by-nc-sa/4.0/" target="_blank" rel="noreferrer">CC BY-NC-SA 4.0</a></li>
              <li><a href="https://github.com/boussaid001/glybette/blob/main/LICENSE" target="_blank" rel="noreferrer">License text</a></li>
              <li><a href="mailto:contact@glybette.com">Commercial licensing</a></li>
            </ul>
          </nav>
        </div>

        <div className="lp-footer-wordmark" aria-hidden="true">
          <img src="/brand/glybette-wordmark.png" alt="" />
        </div>

        <div className="lp-footer-bottom">
          <span>
            © 2026 <a href="https://boussaidmohamedamine.com/" target="_blank" rel="noreferrer">Boussaid Mohamed Amine</a> — original author.
            Licensed CC BY-NC-SA 4.0.
          </span>
          <span>Made in Tunisia, on a canvas with no edges.</span>
        </div>
      </div>
    </footer>
  );
}
