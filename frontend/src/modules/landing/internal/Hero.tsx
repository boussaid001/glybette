import { Link } from "react-router-dom";

export function Hero() {
  return (
    <section className="lp-hero" id="top">
      <div className="lp-hero-split">
        <div className="lp-hero-copy">
          <div className="lp-hero-badge" aria-hidden="true">
            <img src="/brand/glybette-symbol-monochrome-white.png" alt="" />
          </div>
          <h1>
            the canvas that<br />
            keeps up with <em>your ideas.</em>
          </h1>
          <p className="lp-hero-sub">
            Glybette is a free-form design editor that runs in your browser and
            on your desktop. Fast when you are pushing pixels, precise when it
            matters, and still there when the internet is not.
          </p>
          <div className="lp-hero-ctas">
            <Link className="lp-btn lp-btn-lime" to="/editor">
              start creating <span className="arr" aria-hidden="true">→</span>
            </Link>
            <a className="lp-btn lp-btn-ghost" href="https://github.com/boussaid001/glybette" target="_blank" rel="noreferrer">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 .5C5.65.5.5 5.65.5 12c0 5.08 3.29 9.39 7.86 10.91.58.11.79-.25.79-.55v-2.17c-3.2.7-3.87-1.36-3.87-1.36-.52-1.33-1.28-1.68-1.28-1.68-1.04-.71.08-.7.08-.7 1.15.08 1.76 1.18 1.76 1.18 1.03 1.75 2.69 1.25 3.34.95.1-.74.4-1.25.72-1.53-2.55-.29-5.23-1.28-5.23-5.68 0-1.26.45-2.28 1.18-3.09-.12-.29-.51-1.46.11-3.04 0 0 .96-.31 3.15 1.18a10.9 10.9 0 0 1 5.74 0c2.19-1.49 3.15-1.18 3.15-1.18.62 1.58.23 2.75.11 3.04.74.81 1.18 1.83 1.18 3.09 0 4.41-2.69 5.38-5.25 5.66.41.35.77 1.05.77 2.12v3.15c0 .3.21.67.8.55A11.5 11.5 0 0 0 23.5 12C23.5 5.65 18.35.5 12 .5z"/></svg>
              star on github
            </a>
          </div>
          <div className="lp-hero-platforms" aria-label="Available on web, Windows and Linux">
            <span title="Web">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"><circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c2.5 2.6 3.9 5.7 3.9 9S14.5 18.4 12 21c-2.5-2.6-3.9-5.7-3.9-9S9.5 5.6 12 3z"/></svg>
            </span>
            <span title="Windows">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="currentColor"><path d="M3 5.5 10.5 4.4v7.1H3zM11.6 4.2 21 3v8.5h-9.4zM3 12.4h7.5v7.1L3 18.4zM11.6 12.4H21V21l-9.4-1.3z"/></svg>
            </span>
            <span title="Linux">
              <svg width="15" height="15" viewBox="0 0 24 24" fill="currentColor"><path d="M12 2c-2.5 0-4.2 2.2-4.2 4.8 0 .8.1 1.5.3 2.2-1.2.7-2.1 2-2.1 3.7 0 .6.1 1.1.3 1.6-.7.5-1.3 1.2-1.3 2.2 0 1.5 1.2 2.5 2.7 2.5.4 0 .8-.1 1.1-.2.7 1 1.9 1.7 3.2 1.7s2.5-.7 3.2-1.7c.3.1.7.2 1.1.2 1.5 0 2.7-1 2.7-2.5 0-1-.6-1.7-1.3-2.2.2-.5.3-1 .3-1.6 0-1.7-.9-3-2.1-3.7.2-.7.3-1.4.3-2.2C16.2 4.2 14.5 2 12 2z"/></svg>
            </span>
            <small>web · windows · linux — same editor</small>
          </div>
        </div>

        <div className="lp-hero-visual">
          <div className="lp-hero-panel" aria-hidden="true" />
          <div className="lp-stage" role="img" aria-label="Preview of the Glybette editor canvas with shapes, text and selection tools">
            <div className="lp-stage-bar">
              <i /><i /><i />
              <span>untitled-design — Glybette</span>
            </div>
            <div className="lp-stage-canvas">
              <div className="lp-sh lp-sh-circle" />
              <div className="lp-sh lp-sh-rect" />
              <div className="lp-sh lp-sh-text">
                <b>Design is thinking made visual.</b>
                <i /><i />
              </div>
              <div className="lp-sh lp-sh-pill">Drag me anywhere</div>
              <div className="lp-sh lp-sh-select" />
              <svg className="lp-sh lp-sh-squiggle" viewBox="0 0 120 60" aria-hidden="true">
                <path d="M4 40 C 24 4, 44 56, 64 22 S 104 44, 116 16" fill="none" stroke="#ffb36b" strokeWidth="6" strokeLinecap="round" />
              </svg>
            </div>
          </div>
          <div className="lp-chip lp-chip-1"><i style={{ background: "#63e6b8" }} />Objects snap into place</div>
          <div className="lp-chip lp-chip-2"><i style={{ background: "#171821" }} />60 fps, thousands of elements</div>
        </div>
      </div>
    </section>
  );
}
