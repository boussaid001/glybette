const layers = [
  { name: "Launch poster", meta: "Frame", tone: "#d7ff3f", active: true },
  { name: "Hero lockup", meta: "Group", tone: "#6ec5ff", active: false },
  { name: "Palette notes", meta: "Text", tone: "#ffb36b", active: false },
  { name: "Texture board", meta: "Image", tone: "#b49bff", active: false },
];

const fields = [
  { key: "X", value: "−74" },
  { key: "Y", value: "68" },
  { key: "W", value: "300" },
  { key: "H", value: "178" },
];

const swatches = ["#d7ff3f", "#6ec5ff", "#ff6b57", "#f8f7f2"];

const formats = [
  { name: "PNG", meta: "1080 × 1080 · 2×" },
  { name: "SVG", meta: "vector · lossless" },
  { name: "PDF", meta: "print · CMYK" },
  { name: "JPEG", meta: "thumb · 512px" },
];

export function Gallery() {
  return (
    <section className="lp-section lp-detail-section" id="details">
      <div className="lp-wrap">
        <div className="lp-section-head">
          <h2>The interface explains itself.</h2>
          <p>
            Structure, properties and output are visible only where they help
            the work in front of you.
          </p>
        </div>
        <div className="lp-detail-grid">
          <article className="lp-detail-card">
            <h3>Scene structure</h3>
            <p>
              Named layers and groups keep large boards readable as they grow.
            </p>
            <div className="lp-vignette" aria-hidden="true">
              {layers.map((layer) => (
                <div
                  key={layer.name}
                  className={`lp-vrow${layer.active ? " is-active" : ""}`}
                >
                  <i style={{ background: layer.tone }} />
                  <strong>{layer.name}</strong>
                  <span>{layer.meta}</span>
                </div>
              ))}
            </div>
          </article>

          <article className="lp-detail-card">
            <h3>Precise properties</h3>
            <p>
              Position, size, radius, color and guides stay visible without
              taking over the canvas.
            </p>
            <div className="lp-vignette" aria-hidden="true">
              <div className="lp-vfields">
                {fields.map((field) => (
                  <div className="lp-vfield" key={field.key}>
                    <span>{field.key}</span>
                    <b>{field.value}</b>
                  </div>
                ))}
              </div>
              <div className="lp-vswatches">
                {swatches.map((swatch) => (
                  <i key={swatch} style={{ background: swatch }} />
                ))}
                <span>fill</span>
              </div>
            </div>
          </article>

          <article className="lp-detail-card">
            <h3>Portable output</h3>
            <p>
              Open formats make the board useful outside the editor that
              created it.
            </p>
            <div className="lp-vignette" aria-hidden="true">
              {formats.map((format) => (
                <div className="lp-vrow" key={format.name}>
                  <strong>{format.name}</strong>
                  <span>{format.meta}</span>
                </div>
              ))}
              <div className="lp-vfoot">
                <span>4 presets</span>
                <span className="lp-vexport">Export</span>
              </div>
            </div>
          </article>
        </div>
      </div>
    </section>
  );
}
