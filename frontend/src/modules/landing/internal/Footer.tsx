import { Link } from "react-router-dom";

type FooterLink = { label: string; href: string; internal?: boolean };

const groups: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Features", href: "#features" },
      { label: "Surfaces", href: "#surfaces" },
      { label: "Automation", href: "#workflow" },
      { label: "Pricing", href: "/pricing", internal: true },
      { label: "Sign in", href: "/signin", internal: true },
    ],
  },
  {
    title: "Download",
    links: [
      {
        label: "Windows app",
        href: "https://github.com/boussaid001/glybette/releases",
      },
      {
        label: "Linux app",
        href: "https://github.com/boussaid001/glybette/releases",
      },
      { label: "Cloud · browser", href: "/signin", internal: true },
    ],
  },
  {
    title: "Project",
    links: [
      { label: "GitHub", href: "https://github.com/boussaid001/glybette" },
      {
        label: "Contribute",
        href: "https://github.com/boussaid001/glybette/blob/main/CONTRIBUTING.md",
      },
      {
        label: "Report an issue",
        href: "https://github.com/boussaid001/glybette/issues",
      },
      {
        label: "Releases",
        href: "https://github.com/boussaid001/glybette/releases",
      },
    ],
  },
  {
    title: "Author",
    links: [
      {
        label: "Boussaid Mohamed Amine",
        href: "https://boussaidmohamedamine.com/",
      },
      { label: "Contact", href: "mailto:contact@glybette.com" },
    ],
  },
  {
    title: "Legal",
    links: [
      { label: "Terms", href: "/terms", internal: true },
      { label: "Privacy", href: "/privacy", internal: true },
      {
        label: "CC BY-NC-SA 4.0",
        href: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
      },
    ],
  },
];

export function Footer() {
  const scrollTo =
    (href: string) => (event: React.MouseEvent<HTMLAnchorElement>) => {
      event.preventDefault();
      document
        .querySelector(href)
        ?.scrollIntoView({ behavior: "smooth", block: "start" });
    };

  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <div className="lp-footer-top">
          <div>
            <a
              className="lp-footer-brand"
              href="#top"
              onClick={(event) => {
                event.preventDefault();
                window.scrollTo({ top: 0, behavior: "smooth" });
              }}
            >
              <img
                src="/brand/glybette-symbol.png"
                alt=""
                width={26}
                height={26}
              />
              <strong>Glybette</strong>
            </a>
            <p>A fast, free-form design editor for visual work.</p>
            <p className="lp-footer-fine">
              Browser and desktop. Same canvas, same files.
            </p>
          </div>
          {groups.map((group) => (
            <nav key={group.title} aria-label={group.title}>
              <h3>{group.title}</h3>
              <ul>
                {group.links.map((link) => (
                  <li key={link.label}>
                    {link.internal ? (
                      <Link to={link.href}>{link.label}</Link>
                    ) : link.href.startsWith("http") ? (
                      <a href={link.href} target="_blank" rel="noreferrer">
                        {link.label}
                      </a>
                    ) : (
                      <a href={link.href} onClick={scrollTo(link.href)}>
                        {link.label}
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            </nav>
          ))}
        </div>
        <div className="lp-footer-bottom">
          <span>© 2026 Boussaid Mohamed Amine. Licensed CC BY-NC-SA 4.0.</span>
          <span>Made in Tunisia.</span>
        </div>
      </div>
    </footer>
  );
}
