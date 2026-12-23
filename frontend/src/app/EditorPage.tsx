import { EditorCanvas, useCameraStore } from '@modules/editor-engine'
import { Link } from 'react-router-dom'

function ZoomIndicator() {
  const zoom = useCameraStore((state) => state.camera.zoom)
  return <span className="zoom-indicator">{Math.round(zoom * 100)}%</span>
}

export default function EditorPage() {
  return (
    <div className="app-shell">
      <header className="app-header">
        <Link to="/" className="app-title" style={{ color: 'inherit', textDecoration: 'none' }}>Glybette</Link>
        <ZoomIndicator />
      </header>
      <main className="app-main">
        <EditorCanvas />
      </main>
    </div>
  )
}
