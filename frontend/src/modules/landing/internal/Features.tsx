const panColors = ["#d7ff3f", "#ff6b57", "#6ec5ff", "#b49bff", "#ffb36b", "#63e6b8"];

export function Features() {
  return (
    <section className="lp-features" id="features">
      <div className="lp-wrap">
        <div className="lp-sec-head lp-reveal">
          <span className="lp-eyebrow">The craft</span>
          <h2>Built like an engine. Finished like an instrument.</h2>
          <p>
            Every part of Glybette exists for a reason. No chrome for the sake of
            chrome — just a sharp set of capabilities that stay out of your way.
          </p>
        </div>

        <div className="lp-fgrid">
          <article className="lp-fcard lp-f1 lp-reveal">
            <h3>Fast is a feature.</h3>
            <p>
              A scene-graph renderer with spatial indexing and frame budgeting
              keeps the canvas fluid while your document grows. Pan across
              thousands of elements — the frame rate does not flinch.
            </p>
            <div className="lp-fps" aria-hidden="true">
              <i /><i /><i /><i /><i /><i /><i /><i />
            </div>
            <div className="lp-fps-num" aria-hidden="true">60<small>fps at full canvas</small></div>
          </article>

          <article className="lp-fcard lp-f2 lp-reveal lp-reveal-d1">
            <h3>No edges. No end.</h3>
            <p>An infinite canvas — the page boundary is a habit, not a law.</p>
            <div className="lp-inf" aria-hidden="true">
              <div>
                {panColors.concat(panColors).map((c, i) => (
                  <b key={i} style={{ background: c }} />
                ))}
              </div>
            </div>
          </article>

          <article className="lp-fcard lp-f3 lp-reveal lp-reveal-d2">
            <h3>Snapping that reads your mind.</h3>
            <p>Smart guides appear exactly when you need them.</p>
            <div className="lp-snap" aria-hidden="true"><i /></div>
          </article>

          <article className="lp-fcard lp-f4 lp-reveal">
            <h3>Unplugged and unbothered.</h3>
            <p>
              Glybette is offline-first. Your files live on your machine, your
              work saves as you go, and a dead connection is a footnote — not a
              roadblock.
            </p>
            <div className="lp-off lp-fvisual">
              <span className="badge" aria-hidden="true">
                <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="#d7ff3f" strokeWidth="2" strokeLinecap="round">
                  <path d="M1 9l2-2c4.5-4.5 13.5-4.5 18 0l2 2" opacity="0.4" />
                  <path d="M5 13l2-2c2.8-2.8 7.2-2.8 10 0l2 2" opacity="0.4" />
                  <path d="M9 17l2-2c.6-.6 1.4-.6 2 0l2 2" opacity="0.4" />
                  <circle cx="12" cy="20" r="1.4" fill="#d7ff3f" stroke="none" opacity="0.4" />
                  <line x1="2.5" y1="2.5" x2="21.5" y2="21.5" />
                </svg>
              </span>
              <div>
                <strong>100% functional offline</strong>
                <small>Verified: full editor, zero network</small>
              </div>
            </div>
          </article>

          <article className="lp-fcard lp-f5 lp-reveal lp-reveal-d1">
            <h3>Same soul on every screen.</h3>
            <p>
              One editor, two surfaces. Open it in a browser tab or install the
              desktop app — the craft, the shortcuts, and the files are the same.
            </p>
            <div className="lp-surf lp-fvisual" aria-hidden="true">
              <div className="mon" />
              <div className="tab" />
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
