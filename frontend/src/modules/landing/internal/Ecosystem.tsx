export function Ecosystem() {
  return (
    <section className="lp-section lp-dark-section" id="surfaces">
      <div className="lp-wrap">
        <div className="lp-section-head">
          <h2>One editor. Two ways in.</h2>
          <p>
            Same canvas, same files. Open it in a tab or keep it on your
            machine.
          </p>
        </div>

        <div className="lp-device-stage">
          <div className="lp-laptop" aria-hidden="true">
            <div className="lp-laptop-screen">
              <div className="lp-browser-tabs">
                <span className="lp-tab is-active">
                  <i />
                  Glybette · untitled board
                </span>
                <span className="lp-tab">Release notes</span>
                <span className="lp-tab-new">+</span>
              </div>
              <div className="lp-browser-bar">
                <span className="lp-bar-nav">
                  <svg viewBox="0 0 12 12" width="12" height="12">
                    <path
                      d="M7.5 2 4 6l3.5 4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <svg
                    viewBox="0 0 12 12"
                    width="12"
                    height="12"
                    className="is-dim"
                  >
                    <path
                      d="M4.5 2 8 6l-3.5 4"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                    />
                  </svg>
                  <svg viewBox="0 0 12 12" width="12" height="12">
                    <path
                      d="M9.8 4.2A4.2 4.2 0 1 0 10.5 7M10.4 1.8v2.6H7.8"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.4"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                    />
                  </svg>
                </span>
                <span className="lp-url">
                  <svg viewBox="0 0 10 12" width="9" height="11">
                    <rect
                      x="1"
                      y="5"
                      width="8"
                      height="6"
                      rx="1.5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                    <path
                      d="M3 5V3.5a2 2 0 0 1 4 0V5"
                      fill="none"
                      stroke="currentColor"
                      strokeWidth="1.2"
                    />
                  </svg>
                  glybette.app/editor
                </span>
                <span className="lp-bar-dots">
                  <i />
                  <i />
                </span>
              </div>
              <div className="lp-browser-view">
                <div className="lp-scene-rail">
                  <i className="is-active" />
                  <i />
                  <i />
                  <i />
                </div>
                <div className="lp-scene-canvas">
                  <span className="lp-scene-board" />
                  <span className="lp-scene-note" />
                  <span className="lp-scene-palette" />
                  <span className="lp-scene-select" />
                  <span className="lp-scene-ping" />
                  <svg
                    className="lp-scene-cursor"
                    viewBox="0 0 14 14"
                    width="13"
                    height="13"
                  >
                    <path
                      d="M2 1.5 11 7.5l-4 .8-2 4z"
                      fill="#171821"
                      stroke="#f8f7f2"
                      strokeWidth="1.1"
                      strokeLinejoin="round"
                    />
                  </svg>
                </div>
                <div className="lp-scene-side">
                  <div className="lp-scene-fields">
                    <span />
                    <span />
                    <span />
                    <span />
                  </div>
                  <div className="lp-scene-swatches">
                    <i />
                    <i />
                    <i />
                    <i />
                  </div>
                  <div className="lp-scene-row" />
                  <div className="lp-scene-row" />
                </div>
              </div>
            </div>
            <div className="lp-laptop-base">
              <span className="lp-laptop-notch" />
            </div>
          </div>

          <div className="lp-dev-frame lp-desk" aria-hidden="true">
            <div className="lp-dev-bar lp-dev-bar-app">
              <span className="lp-dev-title">Glybette · untitled.gly</span>
              <span className="lp-dev-ctl">
                <i>–</i>
                <i>□</i>
                <i>×</i>
              </span>
            </div>
            <div className="lp-dev-scene">
              <span className="lp-scene-board lp-scene-board-alt" />
              <span className="lp-scene-note" />
              <span className="lp-scene-select" />
            </div>
            <div className="lp-dev-status">local file · offline ok</div>
          </div>

          <span className="lp-surface-badge" aria-hidden="true">
            one canvas engine
          </span>
        </div>

        <div className="lp-surface-captions">
          <p>
            <strong>Browser</strong>
            Open a tab and start. No install, no account wall.
          </p>
          <p>
            <strong>Desktop</strong>
            Your files, your machine. Work continues offline.
          </p>
        </div>
      </div>
    </section>
  );
}
