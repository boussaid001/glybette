import { useState } from "react";
import type { ReactNode } from "react";

type HeroProps = {
  productPreview: ReactNode;
};

type Platform = "windows" | "macos" | "linux" | "other";

function detectPlatform(): Platform {
  const ua = navigator.userAgent;
  const platform =
    (navigator as { userAgentData?: { platform?: string } }).userAgentData
      ?.platform ?? ua;
  if (/windows/i.test(platform)) return "windows";
  if (/mac|iphone|ipad|ipod/i.test(platform)) return "macos";
  if (/linux/i.test(platform)) return "linux";
  return "other";
}

const platformIcons: Record<Exclude<Platform, "other">, ReactNode> = {
  windows: (
    <path
      d="M3 5.8 10.3 5v5.5H3zM11.3 4.9 21 3.5v7H11.3zM3 11.5h7.3V17L3 16.2zM11.3 11.5H21v7l-9.7-1.3z"
      fill="currentColor"
    />
  ),
  macos: (
    <path
      d="M16.7 12.9c0-2.4 2-3.6 2.1-3.7-1.1-1.7-2.9-1.9-3.5-1.9-1.5-.2-2.9.9-3.7.9-.8 0-1.9-.9-3.2-.8-1.6 0-3.1 1-4 2.4-1.7 2.9-.4 7.3 1.2 9.7.8 1.2 1.8 2.5 3.1 2.4 1.2-.1 1.7-.8 3.2-.8s1.9.8 3.2.8c1.3 0 2.2-1.2 3-2.4.9-1.4 1.3-2.7 1.3-2.8 0 0-2.6-1-2.7-3.8zM14.3 5.6c.7-.8 1.1-1.9 1-3-1 0-2.1.6-2.8 1.4-.6.7-1.1 1.9-1 3 1.1.1 2.1-.6 2.8-1.4z"
      fill="currentColor"
    />
  ),
  linux: (
    <>
      <path
        d="M12 3c-2 0-3.4 1.4-3.4 3.6 0 1.5.4 2.6.9 3.5-1.8 1.2-3 3.3-3 5.7 0 3.4 2.4 5.2 5.5 5.2s5.5-1.8 5.5-5.2c0-2.4-1.2-4.5-3-5.7.5-.9.9-2 .9-3.5C15.4 4.4 14 3 12 3z"
        fill="currentColor"
      />
      <ellipse cx="12" cy="15.2" rx="3.3" ry="4" fill="#f8f7f2" />
      <circle cx="10.9" cy="5.7" r=".65" fill="#f8f7f2" />
      <circle cx="13.1" cy="5.7" r=".65" fill="#f8f7f2" />
      <path d="M11 7h2l-1 1.1z" fill="#ffb36b" />
    </>
  ),
};

const platformLabels: Record<Platform, string> = {
  windows: "Download for Windows",
  macos: "Download for macOS",
  linux: "Download for Linux",
  other: "Download",
};

export function Hero({ productPreview }: HeroProps) {
  const [platform] = useState(detectPlatform);
  const icon = platform === "other" ? null : platformIcons[platform];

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
            {platformLabels[platform]}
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
