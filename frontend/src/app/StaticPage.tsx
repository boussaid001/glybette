import { useEffect } from "react";
import { Link } from "react-router-dom";
import "./static.css";

type Section = {
  heading: string;
  body: string[];
  list?: string[];
};

type Page = {
  title: string;
  intro: string;
  updated?: string;
  sections: Section[];
};

type PageKey = "changelog" | "docs" | "terms" | "privacy";

const pages: Record<PageKey, Page> = {
  changelog: {
    title: "Changelog",
    intro: "Everything new in Glybette, in order.",
    sections: [
      {
        heading: "v0.1 · February 2026",
        body: [
          "The first public build of Glybette.",
        ],
        list: [
          "Infinite canvas with adaptive grid and smooth pan/zoom",
          "Local-first project files (.gly)",
          "Browser and desktop surfaces on one canvas engine",
          "Recipes: scriptable automation for repeated content",
          "Open exports: PNG and SVG",
          "Passwordless sign-in with email code, Google and GitHub",
        ],
      },
      {
        heading: "Coming next",
        body: [
          "Objects, tools and real editing are landing now. Shared boards and " +
            "comments follow when Pro opens.",
        ],
      },
    ],
  },
  docs: {
    title: "Docs",
    intro: "The short version of how Glybette works.",
    sections: [
      {
        heading: "The canvas",
        body: [
          "Glybette is a free-form design editor. The canvas is infinite, the " +
            "grid adapts to your zoom, and every file lives on your machine " +
            "first as a .gly file.",
        ],
      },
      {
        heading: "Surfaces",
        body: [
          "The same editor runs in the browser and as a desktop app for " +
            "Windows and Linux. Files move between them unchanged. Open " +
            "glybette.com in a tab and start, or install the app for " +
            "offline-first work.",
        ],
      },
      {
        heading: "Recipes",
        body: [
          "Recipes are small TypeScript scripts that generate content on a " +
            "schedule: daily posts, weekly digests, batch exports. A recipe " +
            "fills template frames with data and writes real files out.",
        ],
      },
      {
        heading: "Sign-in",
        body: [
          "Sign in is passwordless. Enter your email, receive a 6-digit " +
            "code, and you are in. Google and GitHub sign-in are offered " +
            "alongside. There is no password to forget.",
        ],
      },
    ],
  },
  terms: {
    title: "Terms",
    intro: "The rules for using Glybette, kept readable.",
    updated: "Last updated February 2026",
    sections: [
      {
        heading: "The service",
        body: [
          "Glybette is a design editor provided as-is by Boussaid Mohamed " +
            "Amine. The Free tier is free for one person, forever. Pro " +
            "features are free until March 2027, then $15 per seat per " +
            "month.",
        ],
      },
      {
        heading: "Your work",
        body: [
          "Everything you create is yours. Files live on your machine by " +
            "default and we claim no rights over your designs, exports or " +
            "data.",
        ],
      },
      {
        heading: "License",
        body: [
          "The Glybette source code and brand assets are shared under " +
            "CC BY-NC-SA 4.0: you may study, adapt and share them " +
            "non-commercially with attribution.",
        ],
      },
      {
        heading: "Fair use",
        body: [
          "Do not abuse the service, attempt to break it, or use it for " +
            "unlawful content. We may suspend access for abuse.",
        ],
      },
    ],
  },
  privacy: {
    title: "Privacy",
    intro: "Glybette is local-first. There is very little data to talk about.",
    updated: "Last updated February 2026",
    sections: [
      {
        heading: "What we store",
        body: [
          "Your canvas files live on your device. We do not hold copies of " +
            "your designs.",
        ],
        list: [
          "Email address, only to send your sign-in code",
          "Basic server logs kept temporarily for security",
        ],
      },
      {
        heading: "What we do not do",
        body: [
          "No tracking pixels, no advertising, no sale of personal data, no " +
            "analytics that identify you across the web.",
        ],
      },
      {
        heading: "Third parties",
        body: [
          "If you sign in with Google or GitHub, their own privacy policies " +
            "apply to that step. We receive only the minimum profile needed " +
            "to identify your account.",
        ],
      },
      {
        heading: "Contact",
        body: ["Questions or deletion requests: contact@glybette.com."],
      },
    ],
  },
};

const titles: Record<PageKey, string> = {
  changelog: "Changelog",
  docs: "Docs",
  terms: "Terms",
  privacy: "Privacy",
};

type StaticPageProps = {
  page: PageKey;
};

export default function StaticPage({ page }: StaticPageProps) {
  const content = pages[page];

  useEffect(() => {
    document.title = `${titles[page]} · Glybette`;
  }, [page]);

  return (
    <div className="sp">
      <header className="sp-header">
        <Link className="sp-logo" to="/" aria-label="Glybette home">
          <img src="/brand/glybette-symbol.png" alt="" width={28} height={28} />
          <span>Glybette</span>
        </Link>
        <Link className="sp-signin" to="/signin">
          Sign in
        </Link>
      </header>

      <main className="sp-main">
        <h1>{content.title}</h1>
        <p className="sp-intro">{content.intro}</p>
        {content.updated ? <p className="sp-updated">{content.updated}</p> : null}

        {content.sections.map((section) => (
          <section className="sp-section" key={section.heading}>
            <h2>{section.heading}</h2>
            {section.body.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
            {section.list ? (
              <ul>
                {section.list.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            ) : null}
          </section>
        ))}
      </main>

      <footer className="sp-footer">
        <Link to="/">Back to glybette.com</Link>
      </footer>
    </div>
  );
}
