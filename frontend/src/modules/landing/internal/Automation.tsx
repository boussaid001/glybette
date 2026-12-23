const recipes = [
  {
    name: "daily-post",
    meta: "Daily · 07:00",
    runs: "148 runs",
    active: true,
    tone: "#d7ff3f",
  },
  {
    name: "weekly-digest",
    meta: "Mon · 08:30",
    runs: "36 runs",
    active: false,
    tone: "#6ec5ff",
  },
  {
    name: "launch-banners",
    meta: "On merge to main",
    runs: "12 runs",
    active: false,
    tone: "#ffb36b",
  },
];

const posts = [
  { day: "MON", title: "Behind the build", file: "mon-build.png", accent: "#6ec5ff" },
  { day: "TUE", title: "Template drop", file: "tue-template.png", accent: "#d7ff3f" },
  { day: "WED", title: "Community picks", file: "wed-picks.png", accent: "#ffb36b" },
  { day: "THU", title: "Roadmap notes", file: "thu-roadmap.png", accent: "#b49bff" },
  { day: "FRI", title: "Week in frames", file: "fri-recap.png", accent: "#ff6b57" },
];

const runSteps = [
  { label: "Input", detail: "calendar/week-24.csv · 5 rows", time: "0.1s" },
  { label: "Frames", detail: "social-1080 × 5 rendered", time: "2.6s" },
  { label: "Assets", detail: "5 hero images matched", time: "0.9s" },
  { label: "Export", detail: "5 PNG → posts/", time: "0.6s" },
];

export function Automation() {
  return (
    <section className="lp-section" id="workflow">
      <div className="lp-wrap">
        <div className="lp-section-head">
          <h2>Script the canvas. Wake up to finished content.</h2>
          <p>
            Give a recipe a source and a schedule. It renders the day&apos;s
            boards before you open the editor.
          </p>
        </div>

        <div className="lp-product">
          <div
            className="lp-app lp-recipe-app"
            role="img"
            aria-label="Glybette recipes: the daily-post recipe runs at 07:00, renders five social frames and exports them as PNG files"
          >
            <div className="lp-app-top" aria-hidden="true">
              <div className="lp-window-dots">
                <i />
                <i />
                <i />
              </div>
              <div className="lp-doc-title">
                <strong>daily-post.recipe</strong>
                <span>Runs daily · 07:00 · calendar/week-24.csv</span>
              </div>
              <div className="lp-doc-actions">
                <span>History</span>
                <span className="is-primary">Run now</span>
              </div>
            </div>

            <div className="lp-recipe-main">
              <aside className="lp-app-panel lp-recipe-rail" aria-hidden="true">
                <div className="lp-panel-head">
                  <strong>Recipes</strong>
                  <span>3</span>
                </div>
                <div className="lp-layer-list">
                  {recipes.map((recipe) => (
                    <div
                      key={recipe.name}
                      className={`lp-layer lp-recipe${recipe.active ? " is-active" : ""}`}
                    >
                      <i style={{ background: recipe.tone }} />
                      <div>
                        <strong>{recipe.name}</strong>
                        <small>
                          {recipe.meta} · {recipe.runs}
                        </small>
                      </div>
                    </div>
                  ))}
                </div>
                <div className="lp-panel-foot">
                  <span>Runner</span>
                  <span>Local · online</span>
                </div>
              </aside>

              <div className="lp-recipe-stage" aria-hidden="true">
                <div className="lp-stage-head">
                  <span>Output · week 24</span>
                  <span>5 frames</span>
                </div>
                <div className="lp-post-grid">
                  {posts.map((post) => (
                    <article className="lp-post" key={post.file}>
                      <div
                        className="lp-post-art"
                        style={{ background: post.accent }}
                      >
                        <span>{post.day}</span>
                      </div>
                      <strong>{post.title}</strong>
                      <small>{post.file} · 1080×1080</small>
                    </article>
                  ))}
                </div>
              </div>

              <aside
                className="lp-app-panel lp-app-inspector lp-run-panel"
                aria-hidden="true"
              >
                <div className="lp-panel-head">
                  <strong>Run #148</strong>
                  <span>Done</span>
                </div>
                <div className="lp-run-steps">
                  {runSteps.map((step) => (
                    <div className="lp-run-step" key={step.label}>
                      <i>
                        <svg viewBox="0 0 10 10" width="8" height="8">
                          <path
                            d="M1.5 5.5 4 8l4.5-5.5"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="1.6"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                          />
                        </svg>
                      </i>
                      <div>
                        <strong>{step.label}</strong>
                        <small>{step.detail}</small>
                      </div>
                      <span>{step.time}</span>
                    </div>
                  ))}
                </div>
                <div className="lp-panel-foot">
                  <span>4.2s total</span>
                  <span>Next 07:00</span>
                </div>
              </aside>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
