const cases = [
  {
    who: "The student",
    title: "Deadlines do not care about your learning curve.",
    body: "Project boards, defense posters, pitch visuals — laid out in minutes, not learned in semesters. The tool disappears; the deadline gets met.",
    cls: "lp-case-1",
    art: ["lp-c-art1", "lp-c-art1b"],
  },
  {
    who: "The designer",
    title: "Moodboard to mockup without switching religion.",
    body: "Explore freely on an infinite canvas, then tighten everything with precision snapping and real typography. Chaos and control in the same document.",
    cls: "lp-case-2",
    art: ["lp-c-art2", "lp-c-art2b"],
  },
  {
    who: "The maker",
    title: "Ship the visual while the idea is still warm.",
    body: "Launch graphics, event posters, social cards. When inspiration shows up at 1 a.m. with no wifi, Glybette shows up too.",
    cls: "lp-case-3",
    art: ["lp-c-art3", "lp-c-art3b"],
  },
  {
    who: "The educator",
    title: "Explain it once — visually.",
    body: "Diagrams, course visuals, and boards that make abstract ideas concrete. Because a good canvas beats a thousand bullet points.",
    cls: "lp-case-4",
    art: ["lp-c-art4", "lp-c-art4b"],
  },
];

export function UseCases() {
  return (
    <section className="lp-cases" id="stories">
      <div className="lp-wrap">
        <div className="lp-sec-head lp-reveal">
          <span className="lp-eyebrow">Stories</span>
          <h2>Different people. Same blank canvas.</h2>
          <p>
            Glybette does not ask what you do for a living. It asks what you are
            trying to make — then gets out of the way.
          </p>
        </div>
        <div className="lp-cases-grid">
          {cases.map((c, i) => (
            <article key={c.who} className={`lp-case ${c.cls} lp-reveal lp-reveal-d${i % 3}`}>
              <div className="lp-case-art" aria-hidden="true">
                {c.art.map((a) => <div key={a} className={a} />)}
              </div>
              <span className="who">{c.who}</span>
              <h3>{c.title}</h3>
              <p>{c.body}</p>
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
