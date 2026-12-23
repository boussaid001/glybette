import { Link } from "react-router-dom";

export function FinalCTA() {
  return (
    <section className="lp-final">
      <div className="lp-wrap">
        <h2>Start with a blank canvas.</h2>
        <p>
          Open Glybette, place the first object, and see whether the idea keeps
          moving.
        </p>
        <Link className="lp-btn lp-btn-ink" to="/editor">
          Open the editor
        </Link>
      </div>
    </section>
  );
}
