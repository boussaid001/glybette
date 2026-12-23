import { Link } from "react-router-dom";

type FooterLink = { label: string; href: string; internal?: boolean };

const groups: { title: string; links: FooterLink[] }[] = [
  {
    title: "Product",
    links: [
      { label: "Product", href: "#features" },
      { label: "Surfaces", href: "#surfaces" },
      { label: "Workflow", href: "#workflow" },
      { label: "Open the editor", href: "/editor", internal: true },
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
      {
        label: "CC BY-NC-SA 4.0",
        href: "https://creativecommons.org/licenses/by-nc-sa/4.0/",
      },
    ],
  },
];

export function Footer() {
  return (
    <footer className="lp-footer">
      <div className="lp-wrap">
        <div className="lp-footer-top">
          <div>
            <strong>Glybette</strong>
            <p>A fast, free-form design editor for visual work.</p>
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
                      <a href={link.href}>{link.label}</a>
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
