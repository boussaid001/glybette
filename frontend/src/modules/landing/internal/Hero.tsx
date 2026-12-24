import { useState } from "react";
import type { ReactNode } from "react";
import { detectPlatform, platformIcons } from "./platforms";
import type { Platform } from "./platforms";

type HeroProps = {
  productPreview: ReactNode;
};

const platformLabels: Partial<Record<Platform, string>> = {
  windows: "Download for Windows",
  macos: "Download for macOS",
  linux: "Download for Linux",
};

export function Hero({ productPreview }: HeroProps) {
  const [platform] = useState(detectPlatform);
  const icon =
    platform === "other" || platform === "cloud"
      ? null
      : platformIcons[platform];

  return (
    <section className="lp-hero" id="top">
      <div className="lp-wrap lp-hero-inner">
        <h1>Design on a canvas built for momentum.</h1>
        <p className="lp-hero-sub">
          Glybette brings an infinite canvas, direct manipulation, and
          local-first files into one focused editor for the browser and desktop.
        </p>
        <div className="lp-hero-ctas">
          <a
            className="lp-btn lp-btn-secondary lp-btn-download"
            href="https://github.com/boussaid001/glybette/releases"
            target="_blank"
            rel="noreferrer"
          >
            {icon ? (
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                aria-hidden="true"
              >
                {icon}
              </svg>
            ) : (
              <svg
                viewBox="0 0 24 24"
                width="15"
                height="15"
                aria-hidden="true"
              >
                <path
                  d="M12 3v12m0 0 4.5-4.5M12 15l-4.5-4.5M4 19h16"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              </svg>
            )}
            {platformLabels[platform] ?? "Download"}
          </a>
        </div>
        <ul className="lp-hero-facts" aria-label="Product foundations">
          <li>Infinite canvas</li>
          <li>Local-first files</li>
          <li>Open exports</li>
        </ul>
        <div className="lp-product">{productPreview}</div>
      </div>
    </section>
  );
}
