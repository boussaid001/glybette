import { useCollabStore } from "./collabStore";
import { useCameraStore } from "./cameraStore";
import { useDocumentStore } from "./documentStore";

/**
 * Peer cursors + selection outlines, rendered in canvas coordinates.
 * Positioned inside the stage container so pan/zoom transforms apply
 * exactly as they do to the artboard.
 */
export function PresenceOverlay({
  stageBox,
}: {
  stageBox: { left: number; top: number; width: number; height: number };
}) {
  const peers = useCollabStore((s) => s.peers);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const doc = useDocumentStore((s) => s.doc);
  const camera = useCameraStore((s) => s.camera);
  if (!doc) return null;
  const page = doc.pages.find((p) => p.id === activePageId);
  if (!page) return null;

  // world→screen exactly mirrors SlideCanvas's layer offset math
  const artX = stageBox.width / 2 - camera.centerX * camera.zoom;
  const artY = stageBox.height / 2 - camera.centerY * camera.zoom;

  return (
    <>
      {peers.map((peer) => {
        const cursor = peer.cursor;
        const onPage = cursor && cursor.pageId === activePageId;
        // selection outlines on this page
        const selectedEls = (peer.selection ?? [])
          .map((id) => page.elements.find((el) => el.id === id))
          .filter((el) => el != null);
        return (
          <div key={peer.id} style={{ position: "absolute", inset: 0, pointerEvents: "none", zIndex: 40 }}>
            {selectedEls.map((el) => (
              <div
                key={el.id}
                className="ed-peer-selection"
                style={{
                  left: artX + el.x * camera.zoom,
                  top: artY + el.y * camera.zoom,
                  width: el.width * camera.zoom,
                  height: el.height * camera.zoom,
                  borderColor: peer.color,
                }}
              />
            ))}
            {onPage && (
              <div
                className="ed-peer-cursor"
                style={{
                  transform: `translate(${artX + cursor.x * camera.zoom}px, ${artY + cursor.y * camera.zoom}px)`,
                }}
              >
                <svg width="18" height="18" viewBox="0 0 24 24" style={{ filter: "drop-shadow(0 1px 2px rgba(0,0,0,.4))" }}>
                  <path d="M4 2 L20 12 L12 14 L9 22 Z" fill={peer.color} stroke="#fff" strokeWidth="1.5" />
                </svg>
                <span className="ed-peer-nametag" style={{ background: peer.color }}>
                  {peer.name}
                </span>
              </div>
            )}
          </div>
        );
      })}
    </>
  );
}
