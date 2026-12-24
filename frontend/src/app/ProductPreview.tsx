import { worldToScreen } from "@core/camera";
import type { Camera } from "@core/camera";
import { EditorCanvas, useCameraStore } from "@modules/editor-engine";

type WorldObject = {
  id: string;
  className: string;
  x: number;
  y: number;
  width: number;
  height: number;
  content?: string;
  image?: string;
};

const objects: WorldObject[] = [
  {
    id: "poster",
    className: "lp-obj-board",
    x: -370,
    y: -206,
    width: 360,
    height: 252,
    image: "/brand/glybette-logo-horizontal.png",
    content: "Launch poster",
  },
  {
    id: "palette",
    className: "lp-obj-palette",
    x: 58,
    y: -174,
    width: 188,
    height: 128,
    content: "Brand palette",
  },
  {
    id: "icon",
    className: "lp-obj-icon",
    x: 282,
    y: -62,
    width: 92,
    height: 92,
    image: "/brand/glybette-symbol.png",
  },
  {
    id: "note",
    className: "lp-obj-note",
    x: -310,
    y: 92,
    width: 224,
    height: 126,
    content: "Keep the export flow visible",
  },
  {
    id: "selection",
    className: "lp-obj-selection",
    x: 74,
    y: 68,
    width: 300,
    height: 178,
  },
];

const tools = [
  {
    id: "select",
    label: "Select",
    active: true,
    path: "M6 3l13 13-6 1-3 6L6 3z",
  },
  {
    id: "frame",
    label: "Frame",
    active: false,
    path: "M5 5h14v14H5zM8 8h8v8H8z",
  },
  { id: "shape", label: "Shape", active: false, path: "M12 4l8 8-8 8-8-8z" },
  {
    id: "text",
    label: "Text",
    active: false,
    path: "M6 6h12v3H6zM10.5 6h3v12h-3z",
  },
  {
    id: "hand",
    label: "Pan",
    active: false,
    path: "M7 11V6a2 2 0 0 1 4 0v5V5a2 2 0 0 1 4 0v7l3-2v6a6 6 0 0 1-6 6h-2a6 6 0 0 1-6-6v-3a2 2 0 0 1 3-2z",
  },
];

const layers = [
  { name: "Launch poster", type: "Frame", active: true, color: "#d7ff3f" },
  { name: "Hero lockup", type: "Group", active: false, color: "#6ec5ff" },
  { name: "App icon", type: "Image", active: false, color: "#ffb36b" },
  { name: "Palette notes", type: "Text", active: false, color: "#b49bff" },
];

function SceneObjects({ camera }: { camera: Camera }) {
  return (
    <div className="lp-preview-world" aria-hidden="true">
      {objects.map((object, index) => {
        const position = worldToScreen(camera, { x: object.x, y: object.y });
        return (
          <div
            key={object.id}
            className={`lp-world-object ${object.className}`}
            style={{
              width: object.width,
              height: object.height,
              transform: `translate3d(${position.x}px, ${position.y}px, 0) scale(${camera.zoom})`,
              ["--i" as string]: index,
            }}
          >
            {object.image ? <img src={object.image} alt="" /> : null}
            {object.content ? <span>{object.content}</span> : null}
            {object.className === "lp-obj-selection" ? (
              <svg
                className="lp-ants"
                viewBox="0 0 100 100"
                preserveAspectRatio="none"
              >
                <rect
                  x="1"
                  y="1"
                  width="98"
                  height="98"
                  rx="4"
                  fill="none"
                  vectorEffect="non-scaling-stroke"
                />
              </svg>
            ) : null}
          </div>
        );
      })}
    </div>
  );
}

export default function ProductPreview() {
  const camera = useCameraStore((state) => state.camera);
  const zoom = Math.round(camera.zoom * 100);

  return (
    <div
      className="lp-app"
      role="region"
      aria-label="Interactive preview of the Glybette editor"
    >
      <div className="lp-app-top" aria-hidden="true">
        <div className="lp-window-dots">
          <i />
          <i />
          <i />
        </div>
        <img
          className="lp-doc-mark"
          src="/brand/glybette-symbol.png"
          alt=""
          width={20}
          height={20}
        />
        <div className="lp-doc-title">
          <strong>glybette-launch.gly</strong>
          <span>Local file · Saved now</span>
        </div>
        <div className="lp-doc-actions">
          <span>Share</span>
          <span className="is-primary">Export</span>
        </div>
      </div>

      <div className="lp-app-main">
        <div className="lp-app-tools" aria-hidden="true">
          {tools.map((tool) => (
            <span
              key={tool.id}
              className={tool.active ? "is-active" : ""}
              title={tool.label}
            >
              <svg
                viewBox="0 0 24 24"
                width="17"
                height="17"
                fill="currentColor"
              >
                <path d={tool.path} />
              </svg>
            </span>
          ))}
        </div>

        <aside className="lp-app-panel lp-app-layers" aria-hidden="true">
          <div className="lp-panel-head">
            <strong>Layers</strong>
            <span>4</span>
          </div>
          <div className="lp-layer-list">
            {layers.map((layer) => (
              <div
                key={layer.name}
                className={`lp-layer${layer.active ? " is-active" : ""}`}
              >
                <i style={{ background: layer.color }} />
                <div>
                  <strong>{layer.name}</strong>
                  <small>{layer.type}</small>
                </div>
              </div>
            ))}
          </div>
          <div className="lp-panel-foot">
            <span>Pages</span>
            <span>Board 01</span>
          </div>
        </aside>

        <div className="lp-app-viewport">
          <EditorCanvas />
          <SceneObjects camera={camera} />
          <div className="lp-viewport-status" aria-hidden="true">
            <span>{zoom}%</span>
            <small>Drag to pan · Scroll to zoom</small>
          </div>
          <span className="lp-app-ping" aria-hidden="true" />
          <svg
            className="lp-app-cursor"
            viewBox="0 0 14 14"
            width="14"
            height="14"
            aria-hidden="true"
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

        <aside className="lp-app-panel lp-app-inspector" aria-hidden="true">
          <div className="lp-inspector-tabs">
            <span className="is-active">Design</span>
            <span>Prototype</span>
            <span>Export</span>
          </div>
          <div className="lp-field-grid">
            <div className="lp-field">
              <span>X</span>
              <b>-74</b>
            </div>
            <div className="lp-field">
              <span>Y</span>
              <b>68</b>
            </div>
            <div className="lp-field">
              <span>W</span>
              <b>300</b>
            </div>
            <div className="lp-field">
              <span>H</span>
              <b>178</b>
            </div>
          </div>
          <div className="lp-property">
            <span>Fill</span>
            <div className="lp-swatches">
              <i style={{ background: "#d7ff3f" }} />
              <i style={{ background: "#6ec5ff" }} />
              <i style={{ background: "#ff6b57" }} />
              <i style={{ background: "#f8f7f2" }} />
            </div>
          </div>
          <div className="lp-property">
            <span>Corner radius</span>
            <b>18 px</b>
          </div>
          <div className="lp-property">
            <span>Smart guides</span>
            <b>On</b>
          </div>
        </aside>
      </div>
    </div>
  );
}
