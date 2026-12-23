import { Link } from "react-router-dom";

const freeFeatures = [
  "Infinite canvas and adaptive grid",
  "Local-first project files",
  "Open export formats",
  "Recipes and automation",
  "Browser and desktop surfaces",
];

const proFeatures = [
  "Everything in Free",
  "Shared boards for the whole team",
  "Comments on any frame",
  "Member roles and permissions",
  "Shared templates and sections",
];

export function Pricing() {
  return (
    <section className="lp-section" id="pricing">
      <div className="lp-wrap">
        <div className="lp-section-head">
          <h2>Solo stays free. Teams go Pro.</h2>
          <p>
            The editor is free for one person, forever. When your team grows
            into it, Pro joins later.
          </p>
        </div>
        <div className="lp-pricing-grid">
          <article className="lp-price-card">
            <span className="lp-price-tag">Free</span>
            <h3>
              $0 <small>forever</small>
            </h3>
            <p className="lp-price-desc">
              The full editor for one person, in the browser and on the
              desktop.
            </p>
            <ul>
              {freeFeatures.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <Link className="lp-btn lp-btn-secondary lp-price-cta" to="/editor">
              Open the editor
            </Link>
            <span className="lp-price-hint">No credit card required</span>
          </article>

          <article className="lp-price-card lp-price-pro">
            <span className="lp-price-badge">free until March 2027</span>
            <span className="lp-price-tag">Pro</span>
            <h3>
              <span className="lp-price-old">$15</span> $0{" "}
              <small>/mo per seat</small>
            </h3>
            <p className="lp-price-desc">
              For teams that share boards, comments and templates inside one
              canvas.
            </p>
            <ul>
              {proFeatures.map((feature) => (
                <li key={feature}>{feature}</li>
              ))}
            </ul>
            <Link className="lp-btn lp-btn-lime lp-price-cta" to="/editor">
              Start free
            </Link>
            <span className="lp-price-hint">
              then $15/mo per seat after March 2027
            </span>
          </article>
        </div>
      </div>
    </section>
  );
}
