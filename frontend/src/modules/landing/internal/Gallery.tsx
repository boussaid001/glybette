const items = [
  { cls: "lp-g1", cap: "Event poster" },
  { cls: "lp-g2", cap: "Campaign card" },
  { cls: "lp-g3", cap: "Portfolio cover", text: null },
  { cls: "lp-g4", cap: "Pitch deck slide" },
  { cls: "lp-g5", cap: "Generative art print", text: "Chromatic study nº 4" },
  { cls: "lp-g6", cap: "Brand board" },
];

export function Gallery() {
  return (
    <section className="lp-gallery" id="gallery">
      <div className="lp-wrap">
        <div className="lp-sec-head lp-reveal">
          <span className="lp-eyebrow">Made with Glybette</span>
          <h2>Proof, not promises.</h2>
          <p>
            Posters, boards, covers, and slides — the kind of work a free canvas
            invites. Each piece below started as nothing.
          </p>
        </div>
        <div className="lp-gal-grid">
          {items.map((it, i) => (
            <a key={it.cls} href="/editor" className={`lp-gal lp-reveal lp-reveal-d${i % 3}`} aria-label={`${it.cap} — open the editor`}>
              <div className={`lp-gal-body ${it.cls}`}>
                {it.text ? <span>{it.text}</span> : null}
              </div>
              <span className="lp-gal-cap">{it.cap}</span>
            </a>
          ))}
        </div>
      </div>
    </section>
  );
}
