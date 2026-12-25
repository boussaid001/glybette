/**
 * Public API of the editor-engine module. Everything not exported here is
 * private to the module — enforced by scripts/check-architecture.mjs.
 */
export { EditorCanvas } from './internal/EditorCanvas'
export { useCameraStore } from './internal/cameraStore'
export { EditorWorkspace } from './internal/Workspace'
export { useDocumentStore } from './internal/documentStore'
export { PublicPlayer } from './internal/PublicPlayer'
