import { useEffect } from "react";
import { Link } from "react-router-dom";
import { Footer, Pricing } from "@modules/landing";
import "./static.css";

export default function PricingPage() {
  useEffect(() => {
    document.title = "Pricing · Glybette";
  }, []);

  return (
    <div className="lp">
      <header className="sp-header">
        <Link className="sp-logo" to="/" aria-label="Glybette home">
          <img src="/brand/glybette-symbol.png" alt="" width={28} height={28} />
          <span>Glybette</span>
        </Link>
        <Link className="sp-signin" to="/signin">
          Sign in
        </Link>
      </header>
      <main>
        <Pricing />
      </main>
      <Footer />
    </div>
  );
}
