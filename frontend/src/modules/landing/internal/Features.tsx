const features = [
  {
    title: "A canvas with real coordinates",
    body: "Pan and zoom stay anchored to the document, not the viewport. The grid adapts to scale so spatial judgement survives every zoom level.",
    meta: ["Infinite canvas", "Adaptive grid"],
  },
  {
    title: "Direct manipulation first",
    body: "Selection, movement, alignment and editing happen where the work is. Tools stay close to the canvas instead of pulling attention into dialogs.",
    meta: ["Precise transforms", "Contextual controls"],
  },
  {
    title: "Files that remain yours",
    body: "Projects are designed around local ownership and open output, so a board can move between browser, desktop and the tools you already use.",
    meta: ["Local-first", "Portable output"],
  },
];

export function Features() {
  return (
    <section className="lp-section" id="features">
      <div className="lp-wrap">
        <div className="lp-section-head">
          <h2>Made for the distance between idea and layout.</h2>
          <p>
            Glybette keeps the mechanics quiet: move freely when you are
            exploring, then tighten the work with precise controls when it is
            ready.
          </p>
        </div>
        <div className="lp-feature-grid">
          {features.map((feature) => (
            <article className="lp-feature-card" key={feature.title}>
              <h3>{feature.title}</h3>
              <p>{feature.body}</p>
              <div>
                {feature.meta.map((item) => (
                  <span key={item}>{item}</span>
                ))}
              </div>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
