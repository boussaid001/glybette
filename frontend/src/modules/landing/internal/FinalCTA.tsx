import { Link } from "react-router-dom";

export function FinalCTA() {
  return (
    <section className="lp-final">
      <div className="lp-wrap">
        <h2 className="lp-reveal">
          Start designing with{" "}
          <img className="lp-final-mark" src="/brand/glybette-wordmark.png" alt="Glybette" />
        </h2>
        <p className="lp-reveal lp-reveal-d1">
          It costs nothing to open, nothing to try, and exactly one click to
          find out whether your next idea fits on it.
        </p>
        <div className="lp-reveal lp-reveal-d2">
          <Link className="lp-btn lp-btn-ink" to="/editor">
            Open the editor <span className="arr" aria-hidden="true">→</span>
          </Link>
        </div>
        <small className="lp-reveal lp-reveal-d3">No account · no install · no excuse</small>
      </div>
    </section>
  );
}
