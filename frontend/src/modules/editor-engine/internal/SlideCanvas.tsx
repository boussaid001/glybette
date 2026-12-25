import { useCallback, useEffect, useRef } from "react";
import { Layer, Rect, Stage, Transformer } from "react-konva";
import type Konva from "konva";
import { updateElement } from "@core/document";
import type { Element } from "@core/document";
import { useResizeObserver } from "@shared/hooks";
import { useCameraStore } from "./cameraStore";
import { fitCamera } from "./fitCamera";
import { useDocumentStore } from "./documentStore";
import { ImageNode, ShapeNode, TextNode } from "./nodes";

const ZOOM_INTENSITY = 0.0015;

/**
 * The slide-centric editing surface. Unlike the infinite-canvas preview, the
 * document here is a fixed artboard: the active page renders at world origin
 * (0,0)→(width,height) and the camera starts fitted to it. Wheel zooms at the
 * cursor, dragging empty space pans, clicking empty space deselects.
 */
export function SlideCanvas({
  onEditText,
}: {
  onEditText: (element: Element) => void;
}) {
  const { ref, size } = useResizeObserver<HTMLDivElement>();
  const camera = useCameraStore((s) => s.camera);
  const setCamera = useCameraStore((s) => s.setViewport);
  const pan = useCameraStore((s) => s.pan);
  const zoomAtPoint = useCameraStore((s) => s.zoomAtPoint);

  const doc = useDocumentStore((s) => s.doc);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const selectedId = useDocumentStore((s) => s.selectedId);
  const select = useDocumentStore((s) => s.select);
  const mutate = useDocumentStore((s) => s.mutate);

  const page = doc?.pages.find((p) => p.id === activePageId) ?? doc?.pages[0];

  const panState = useRef<{ lastX: number; lastY: number; moved: number } | null>(null);
  const nodeRefs = useRef(new Map<string, Konva.Node>());
  const trRef = useRef<Konva.Transformer>(null);
  const fittedFor = useRef<string | null>(null);

  // fit once per document when the viewport size becomes known
  useEffect(() => {
    if (!doc || size.width === 0 || fittedFor.current === doc.id) return;
    fittedFor.current = doc.id;
    useCameraStore.setState({ camera: fitCamera(size.width, size.height, doc.width, doc.height) });
  }, [doc, size]);

  useEffect(() => {
    if (size.width > 0 && size.height > 0) setCamera(size.width, size.height);
  }, [size, setCamera]);

  // attach the transformer to the selected node
  useEffect(() => {
    const tr = trRef.current;
    if (!tr) return;
    const node = selectedId ? nodeRefs.current.get(selectedId) : undefined;
    tr.nodes(node ? [node] : []);
    tr.getLayer()?.batchDraw();
  }, [selectedId, page]);

  const registerNode = useCallback(
    (id: string) => (node: Konva.Node | null) => {
      if (node) nodeRefs.current.set(id, node);
      else nodeRefs.current.delete(id);
    },
    [],
  );

  const handleWheel = (event: Konva.KonvaEventObject<WheelEvent>) => {
    event.evt.preventDefault();
    const stage = event.target.getStage();
    const pointer = stage?.getPointerPosition();
    if (!pointer) return;
    zoomAtPoint(pointer, Math.exp(-event.evt.deltaY * ZOOM_INTENSITY));
  };

  const handlePointerDown = (event: Konva.KonvaEventObject<PointerEvent>) => {
    if (event.target !== event.target.getStage()) return;
    const pointer = event.target.getStage()?.getPointerPosition();
    if (!pointer) return;
    panState.current = { lastX: pointer.x, lastY: pointer.y, moved: 0 };
  };

  const handlePointerMove = (event: Konva.KonvaEventObject<PointerEvent>) => {
    if (!panState.current) return;
    const pointer = event.target.getStage()?.getPointerPosition();
    if (!pointer) return;
    const dx = pointer.x - panState.current.lastX;
    const dy = pointer.y - panState.current.lastY;
    panState.current.moved += Math.abs(dx) + Math.abs(dy);
    pan(dx, dy);
    panState.current = { ...panState.current, lastX: pointer.x, lastY: pointer.y };
  };

  const endPan = () => {
    // a clean click (no drag) on empty space clears the selection
    if (panState.current && panState.current.moved < 4) select(null);
    panState.current = null;
  };

  const changeElement = useCallback(
    (elementId: string, patch: Partial<Element>) => {
      if (!page) return;
      mutate((d) => updateElement(d, page.id, elementId, patch));
    },
    [mutate, page],
  );

  if (!doc || !page) return <div ref={ref} className="ed-canvas" />;

  const layerX = size.width / 2 - camera.centerX * camera.zoom;
  const layerY = size.height / 2 - camera.centerY * camera.zoom;

  return (
    <div ref={ref} className="ed-canvas">
      {size.width > 0 && size.height > 0 && (
        <Stage
          width={size.width}
          height={size.height}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endPan}
          onPointerLeave={endPan}
        >
          <Layer x={layerX} y={layerY} scaleX={camera.zoom} scaleY={camera.zoom}>
            {/* the artboard — shadow+border fake the paper sheet */}
            <Rect
              x={-1.5}
              y={-1.5}
              width={doc.width + 3}
              height={doc.height + 3}
              fill={page.background}
              cornerRadius={2}
              shadowColor="rgba(0,0,0,0.45)"
              shadowBlur={34 / camera.zoom}
              shadowOffsetY={10 / camera.zoom}
              listening={false}
            />
            {page.elements.map((el) => {
              const props = {
                element: el,
                draggable: true,
                onSelect: () => select(el.id),
                onChange: (patch: Partial<Element>) => changeElement(el.id, patch),
                nodeRef: registerNode(el.id),
              };
              switch (el.type) {
                case "text":
                  return (
                    <TextNode
                      key={el.id}
                      {...props}
                      element={el}
                      onDblClick={() => onEditText(el)}
                    />
                  );
                case "shape":
                  return <ShapeNode key={el.id} {...props} element={el} />;
                case "image":
                  return <ImageNode key={el.id} {...props} element={el} />;
              }
            })}
            <Transformer
              ref={trRef}
              rotateEnabled
              flipEnabled={false}
              ignoreStroke
              borderStroke="#8b5cf6"
              borderStrokeWidth={1.6 / camera.zoom}
              anchorStroke="#8b5cf6"
              anchorFill="#ffffff"
              anchorSize={9 / camera.zoom}
              anchorCornerRadius={2}
            />
          </Layer>
        </Stage>
      )}
    </div>
  );
}
