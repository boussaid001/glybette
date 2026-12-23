const principles = [
  "Projects live on your machine first.",
  "Exports use formats other tools understand.",
  "The codebase stays open and inspectable.",
];

export function Connect() {
  return (
    <section className="lp-section" id="principles">
      <div className="lp-wrap">
        <div className="lp-principles-panel">
          <div>
            <h2>
              Your work is <em>yours</em>.
            </h2>
            <p>
              Glybette is built around ownership: local files, open output and
              a project you can inspect instead of a format that holds work
              hostage.
            </p>
          </div>
          <ul>
            {principles.map((principle, index) => (
              <li key={principle}>
                <span>{String(index + 1).padStart(2, "0")}</span>
                {principle}
              </li>
            ))}
          </ul>
        </div>
      </div>
    </section>
  );
}
