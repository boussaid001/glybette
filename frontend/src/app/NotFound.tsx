import { useEffect } from "react";
import { Link } from "react-router-dom";
import "./static.css";

export default function NotFound() {
  useEffect(() => {
    document.title = "404 · Glybette";
  }, []);

  return (
    <div className="sp sp-nf">
      <header className="sp-header sp-nf-header">
        <Link className="sp-logo" to="/" aria-label="Glybette home">
          <img src="/brand/glybette-symbol.png" alt="" width={28} height={28} />
          <span>Glybette</span>
        </Link>
        <Link className="sp-signin" to="/signin">
          Sign in
        </Link>
      </header>

      <main className="sp-nf-stage" aria-hidden="true">
        <div className="sp-nf-select">
          <i className="sp-nf-handle sp-nf-tl" />
          <i className="sp-nf-handle sp-nf-tr" />
          <i className="sp-nf-handle sp-nf-bl" />
          <i className="sp-nf-handle sp-nf-br" />
          <span className="sp-nf-tag">404 · layer missing</span>
        </div>
        <h1 className="sp-nf-code">404</h1>
        <div className="sp-nf-inspector">
          <b>Inspector</b>
          <div className="sp-nf-row">
            <span>object</span>
            <em>this page</em>
          </div>
          <div className="sp-nf-row">
            <span>x</span>
            <em>404</em>
          </div>
          <div className="sp-nf-row">
            <span>y</span>
            <em>lost</em>
          </div>
          <div className="sp-nf-row">
            <span>opacity</span>
            <em>0%</em>
          </div>
          <div className="sp-nf-row">
            <span>locked</span>
            <em>emotionally</em>
          </div>
        </div>
        <svg
          className="sp-nf-cursor"
          viewBox="0 0 14 14"
          width="16"
          height="16"
        >
          <path
            d="M2 1.5 11 7.5l-4 .8-2 4z"
            fill="#171821"
            stroke="#f8f7f2"
            strokeWidth="1.1"
            strokeLinejoin="round"
          />
        </svg>
      </main>

      <div className="sp-nf-copy">
        <h2>Object not found.</h2>
        <p>
          Someone dragged this page past the edge of an infinite canvas.
          It is still out there. Somewhere.
        </p>
        <Link className="sp-signin" to="/">
          Pan back to the canvas
        </Link>
      </div>

      <footer className="sp-nf-status">
        <span>404: page</span>
        <span>selection empty</span>
        <span>zoom 6400%</span>
        <span>last seen: never</span>
      </footer>
    </div>
  );
}
