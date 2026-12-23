import { EditorCanvas, useCameraStore } from '@modules/editor-engine'

function ZoomIndicator() {
  const zoom = useCameraStore((state) => state.camera.zoom)
  return <span className="zoom-indicator">{Math.round(zoom * 100)}%</span>
}

export default function App() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <span className="app-brand">
          <img src="/glybette-symbol.png" alt="Glybette logo" />
          <span className="app-title">Glybette</span>
        </span>
        <ZoomIndicator />
      </header>
      <main className="app-main">
        <EditorCanvas />
      </main>
    </div>
  )
}
