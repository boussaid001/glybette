export function Ecosystem() {
  return (
    <section className="lp-eco" id="surfaces">
      <div className="lp-wrap">
        <div className="lp-sec-head lp-reveal">
          <span className="lp-eyebrow" style={{ color: "rgba(248,247,242,0.5)" }}>Surfaces</span>
          <h2>One editor. Everywhere you work.</h2>
          <p>
            The browser when you are passing through, the desktop when you mean
            business. Same engine underneath — pick the surface, keep the craft.
          </p>
        </div>

        <div className="lp-eco-grid">
          <article className="lp-eco-card lp-reveal">
            <span className="tag">Glybette for the web</span>
            <h3>Zero install. Zero waiting.</h3>
            <p>
              Open a tab and you are already inside the editor. No sign-up wall,
              no loading ceremony — the fastest possible distance between an idea
              and a canvas.
            </p>
            <div className="lp-eco-vis">
              <div className="lp-browser" aria-hidden="true">
                <div className="lp-browser-bar"><i /><i /><i /></div>
                <div className="lp-browser-body" />
              </div>
            </div>
          </article>

          <div className="lp-eco-side">
            <article className="lp-eco-card lp-reveal lp-reveal-d1">
              <span className="tag">Glybette desktop</span>
              <h3>Native, on your terms.</h3>
              <p>
                A real application for Windows and Linux — your files on your
                disk, fully functional without a connection.
              </p>
              <div className="lp-eco-vis">
                <div className="lp-os" aria-label="Available platforms">
                  <span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="#d7ff3f" aria-hidden="true"><path d="M3 5.5 10.5 4.4v7.1H3zM11.6 4.2 21 3v8.5h-9.4zM3 12.4h7.5v7.1L3 18.4zM11.6 12.4H21V21l-9.4-1.3z"/></svg>
                    Windows
                  </span>
                  <span>
                    <svg width="14" height="14" viewBox="0 0 24 24" fill="#d7ff3f" aria-hidden="true"><path d="M12 2c-2.5 0-4.2 2.2-4.2 4.8 0 .8.1 1.5.3 2.2-1.2.7-2.1 2-2.1 3.7 0 .6.1 1.1.3 1.6-.7.5-1.3 1.2-1.3 2.2 0 1.5 1.2 2.5 2.7 2.5.4 0 .8-.1 1.1-.2.7 1 1.9 1.7 3.2 1.7s2.5-.7 3.2-1.7c.3.1.7.2 1.1.2 1.5 0 2.7-1 2.7-2.5 0-1-.6-1.7-1.3-2.2.2-.5.3-1 .3-1.6 0-1.7-.9-3-2.1-3.7.2-.7.3-1.4.3-2.2C16.2 4.2 14.5 2 12 2z"/></svg>
                    Linux
                  </span>
                </div>
              </div>
            </article>

            <article className="lp-eco-card lp-reveal lp-reveal-d2">
              <span className="tag">Always current</span>
              <h3>Updates that find you.</h3>
              <p>
                The desktop app updates itself in the background when you are
                online — and never nags when you are not.
              </p>
              <div className="lp-eco-vis">
                <div className="lp-upd" aria-hidden="true">
                  <div className="bar"><i /></div>
                  <small>Downloading the good stuff…</small>
                </div>
              </div>
            </article>
          </div>
        </div>
      </div>
    </section>
  );
}
