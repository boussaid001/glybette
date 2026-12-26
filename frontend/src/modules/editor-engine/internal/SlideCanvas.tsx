import { useCallback, useEffect, useRef, useState } from "react";
import { Layer, Line as KonvaLine, Rect, Stage, Transformer } from "react-konva";
import type Konva from "konva";
import { computeSnap, expandToGroups, updateElement, updateElements } from "@core/document";
import type { Element } from "@core/document";
import { useResizeObserver } from "@shared/hooks";
import { useCameraStore } from "./cameraStore";
import { useDocumentStore } from "./documentStore";
import { fitCamera } from "./fitCamera";
import { ImageNode, ShapeNode, TextNode, MiscNode } from "./nodes";
import { broadcastPresence } from "./collabClient";

const ZOOM_INTENSITY = 0.0015;
const GUIDE_COLOR = "#ff2fb3";

type Guides = { verticals: number[]; horizontals: number[] };

/**
 * The slide-centric editing surface. The active page renders at world origin
 * and the camera starts fitted to it. Supports: wheel-zoom at cursor, pan on
 * empty space, rubber-band multi-select, shift-click additive selection,
 * smart-guide snapping during drags, grouped multi-drag.
 */
export function SlideCanvas({
  onEditText,
  onContextMenu,
  editingTextId,
}: {
  onEditText: (element: Element) => void;
  onContextMenu: (screenX: number, screenY: number, elementId: string | null) => void;
  editingTextId: string | null;
}) {
  const { ref, size } = useResizeObserver<HTMLDivElement>();
  const camera = useCameraStore((s) => s.camera);

  const doc = useDocumentStore((s) => s.doc);
  const activePageId = useDocumentStore((s) => s.activePageId);
  const selectedIds = useDocumentStore((s) => s.selectedIds);
  const select = useDocumentStore((s) => s.select);
  const mutate = useDocumentStore((s) => s.mutate);

  const page = doc?.pages.find((p) => p.id === activePageId) ?? doc?.pages[0];

  const panState = useRef<{ lastX: number; lastY: number; moved: number } | null>(null);
  const marqueeState = useRef<{ startX: number; startY: number; active: boolean } | null>(null);
  const [marquee, setMarquee] = useState<{ x: number; y: number; width: number; height: number } | null>(null);
  const [guides, setGuides] = useState<Guides>({ verticals: [], horizontals: [] });
  const nodeRefs = useRef(new Map<string, Konva.Node>());
  const stageRef = useRef<Konva.Stage | null>(null);
  const dragStart = useRef(new Map<string, { x: number; y: number }>());
  const trRef = useRef<Konva.Transformer>(null);
  const fittedFor = useRef<string | null>(null);

  // fit once per document when the viewport size becomes known
  useEffect(() => {
    if (!doc || size.width === 0 || fittedFor.current === doc.id) return;
    fittedFor.current = doc.id;
    useCameraStore.setState({ camera: fitCamera(size.width, size.height, doc.width, doc.height) });
  }, [doc, size]);

  useEffect(() => {
    if (size.width > 0 && size.height > 0) useCameraStore.getState().setViewport(size.width, size.height);
  }, [size]);

  // attach the transformer to every selected, unlocked node
  useEffect(() => {
    const tr = trRef.current;
    if (!tr || !page) return;
    const nodes = selectedIds
      .map((id) => nodeRefs.current.get(id))
      .filter((n): n is Konva.Node => Boolean(n));
    tr.nodes(nodes);
    tr.getLayer()?.batchDraw();
  }, [selectedIds, page]);

  const registerNode = useCallback(
    (id: string) => (node: Konva.Node | null) => {
      if (node) nodeRefs.current.set(id, node);
      else nodeRefs.current.delete(id);
    },
    [],
  );

  const toWorld = useCallback(
    (screenX: number, screenY: number) => ({
      x: (screenX - (size.width / 2 - camera.centerX * camera.zoom)) / camera.zoom,
      y: (screenY - (size.height / 2 - camera.centerY * camera.zoom)) / camera.zoom,
    }),
    [camera, size],
  );

  const handleWheel = (event: Konva.KonvaEventObject<WheelEvent>) => {
    event.evt.preventDefault();
    const stage = event.target.getStage();
    const pointer = stage?.getPointerPosition();
    if (!pointer) return;
    useCameraStore.getState().zoomAtPoint(pointer, Math.exp(-event.evt.deltaY * ZOOM_INTENSITY));
  };

  const handlePointerDown = (event: Konva.KonvaEventObject<PointerEvent>) => {
    if (event.target !== event.target.getStage()) return;
    const pointer = event.target.getStage()?.getPointerPosition();
    if (!pointer) return;
    if (event.evt.button === 2) return; // right-click pans nothing — context menu handles it
    panState.current = { lastX: pointer.x, lastY: pointer.y, moved: 0 };
    marqueeState.current = null;
  };

  const handlePointerMove = (event: Konva.KonvaEventObject<PointerEvent>) => {
    const pointer = event.target.getStage()?.getPointerPosition();
    if (!pointer) return;
    const pageId = useDocumentStore.getState().activePageId;
    if (pageId) {
      const world = toWorld(pointer.x, pointer.y);
      broadcastPresence({ cursor: { x: world.x, y: world.y, pageId } });
    }
    if (panState.current) {
      const dx = pointer.x - panState.current.lastX;
      const dy = pointer.y - panState.current.lastY;
      panState.current.moved += Math.abs(dx) + Math.abs(dy);
      // beyond the click threshold an empty-space drag becomes a marquee, not a pan
      if (panState.current.moved > 4 && !marqueeState.current) {
        marqueeState.current = { startX: pointer.x - dx, startY: pointer.y - dy, active: true };
      }
      if (marqueeState.current) {
        const sx = Math.min(marqueeState.current.startX, pointer.x);
        const sy = Math.min(marqueeState.current.startY, pointer.y);
        setMarquee({
          x: sx,
          y: sy,
          width: Math.abs(pointer.x - marqueeState.current.startX),
          height: Math.abs(pointer.y - marqueeState.current.startY),
        });
      }
      panState.current = { ...panState.current, lastX: pointer.x, lastY: pointer.y };
    }
  };

  const endPointer = () => {
    if (marqueeState.current && marquee && page) {
      // convert the screen-space marquee to world space and select intersecting elements
      const tl = toWorld(marquee.x, marquee.y);
      const br = toWorld(marquee.x + marquee.width, marquee.y + marquee.height);
      const hit = page.elements
        .filter((el) => !el.locked)
        .filter(
          (el) =>
            el.x < br.x && el.x + el.width > tl.x && el.y < br.y && el.y + el.height > tl.y,
        )
        .map((el) => el.id);
      select(hit.length ? hit : null);
    } else if (panState.current && panState.current.moved < 4) {
      select(null);
    }
    panState.current = null;
    marqueeState.current = null;
    setMarquee(null);
  };

  const changeElement = useCallback(
    (elementId: string, patch: Partial<Element>) => {
      if (!page) return;
      mutate((d) => updateElement(d, page.id, elementId, patch));
    },
    [mutate, page],
  );

  // --- snapping + grouped drag ---
  const handleDragStart = (el: Element) => {
    if (!page) return;
    dragStart.current.clear();
    // if the dragged element is in the selection, everything selected moves together
    const moving = selectedIds.includes(el.id) ? selectedIds : [el.id];
    for (const id of moving) {
      const target = page.elements.find((e) => e.id === id);
      if (target) dragStart.current.set(id, { x: target.x, y: target.y });
    }
  };

  const handleDragMove = (el: Element, konvaNode: Konva.Node) => {
    if (!doc || !page) return;
    const movingBox = {
      x: konvaNode.x(),
      y: konvaNode.y(),
      width: el.width,
      height: el.height,
    };
    const statics = page.elements
      .filter((e) => e.id !== el.id && !selectedIds.includes(e.id))
      .map((e) => ({ x: e.x, y: e.y, width: e.width, height: e.height }));
    const snap = computeSnap(movingBox, statics, doc.width, doc.height, 8 / camera.zoom);
    if (snap.dx !== 0 || snap.dy !== 0) {
      konvaNode.x(konvaNode.x() + snap.dx);
      konvaNode.y(konvaNode.y() + snap.dy);
    }
    setGuides({ verticals: snap.verticals, horizontals: snap.horizontals });

    // group-drag: apply the delta to every other selected node live
    const start = dragStart.current.get(el.id);
    if (start && selectedIds.length > 1) {
      const dx = konvaNode.x() - start.x;
      const dy = konvaNode.y() - start.y;
      for (const id of selectedIds) {
        if (id === el.id) continue;
        const node = nodeRefs.current.get(id);
        const origin = dragStart.current.get(id);
        if (node && origin) {
          node.x(origin.x + dx);
          node.y(origin.y + dy);
        }
      }
    }
  };

  const handleDragEnd = (el: Element, konvaNode: Konva.Node) => {
    setGuides({ verticals: [], horizontals: [] });
    if (!page) return;
    if (selectedIds.includes(el.id) && selectedIds.length > 1) {
      // one mutation for the whole moving set — one undo step
      const start = dragStart.current.get(el.id);
      if (!start) return;
      const dx = konvaNode.x() - start.x;
      const dy = konvaNode.y() - start.y;
      mutate((d) => {
        let next = d;
        for (const id of selectedIds) {
          const origin = dragStart.current.get(id);
          if (origin) {
            next = updateElements(next, page.id, [id], {
              x: Math.round(origin.x + dx),
              y: Math.round(origin.y + dy),
            } as Partial<Element>);
          }
        }
        return next;
      });
    } else {
      changeElement(el.id, { x: Math.round(konvaNode.x()), y: Math.round(konvaNode.y()) } as Partial<Element>);
    }
    dragStart.current.clear();
  };

  const handleElementClick = (el: Element, shift: boolean) => {
    if (!page) return;
    if (el.groupId) {
      const expanded = expandToGroups(page, [el.id]);
      select(expanded, shift);
    } else {
      select(el.id, shift);
    }
  };

  const handleContextMenu = (event: Konva.KonvaEventObject<PointerEvent>) => {
    event.evt.preventDefault();
    const stageBox = (event.target.getStage()?.container().getBoundingClientRect());
    const node = event.target;
    const elementId = node !== event.target.getStage() ? findElementIdByNode(node) : null;
    if (elementId && !selectedIds.includes(elementId)) handleElementClick(page!.elements.find((e) => e.id === elementId)!, false);
    onContextMenu(
      event.evt.clientX - (stageBox?.left ?? 0),
      event.evt.clientY - (stageBox?.top ?? 0),
      elementId,
    );
  };

  const findElementIdByNode = (node: Konva.Node): string | null => {
    for (const [id, registered] of nodeRefs.current) {
      if (registered === node) return id;
    }
    // Konva hit targets can be children of the registered node — walk up
    let current: Konva.Node | null = node;
    while (current) {
      for (const [id, registered] of nodeRefs.current) {
        if (registered === current) return id;
      }
      current = current.getParent() as Konva.Node | null;
    }
    return null;
  };

  if (!doc || !page) return <div ref={ref} className="ed-canvas" />;

  const layerX = size.width / 2 - camera.centerX * camera.zoom;
  const layerY = size.height / 2 - camera.centerY * camera.zoom;
  const gradientFill = page.backgroundGradient
    ? {
        fillLinearGradientStartPoint: { x: 0, y: 0 },
        fillLinearGradientEndPoint: {
          x: Math.cos((page.backgroundGradient.angle * Math.PI) / 180) * doc.width,
          y: Math.sin((page.backgroundGradient.angle * Math.PI) / 180) * doc.height,
        },
        fillLinearGradientColorStops: [0, page.backgroundGradient.from, 1, page.backgroundGradient.to],
      }
    : { fill: page.background };

  return (
    <div
      ref={ref}
      className="ed-canvas"
      onDoubleClick={(e) => {
        const stage = stageRef.current;
        if (!stage || !page) return;
        const box = stage.container().getBoundingClientRect();
        const point = { x: e.clientX - box.left, y: e.clientY - box.top };
        const node = stage.getIntersection(point);
        if (!node) return;
        const id = findElementIdByNode(node);
        if (!id) return;
        const el = page.elements.find((candidate) => candidate.id === id);
        if (el?.type === "text") onEditText(el);
      }}
    >
      {size.width > 0 && size.height > 0 && (
        <Stage
          ref={stageRef}
          width={size.width}
          height={size.height}
          onWheel={handleWheel}
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={endPointer}
          onPointerLeave={endPointer}
          onContextMenu={handleContextMenu}
        >
          <Layer x={layerX} y={layerY} scaleX={camera.zoom} scaleY={camera.zoom}>
            {/* the artboard — shadow+border fake the paper sheet */}
            <Rect
              x={-1.5}
              y={-1.5}
              width={doc.width + 3}
              height={doc.height + 3}
              cornerRadius={2}
              shadowColor="rgba(0,0,0,0.45)"
              shadowBlur={34 / camera.zoom}
              shadowOffsetY={10 / camera.zoom}
              listening={false}
              {...gradientFill}
            />
            {page.elements.map((el) => {
              const sharedProps = {
                element: el,
                draggable: !el.locked,
                onSelect: (shiftKey: boolean) => handleElementClick(el, shiftKey),
                onChange: (patch: Partial<Element>) => changeElement(el.id, patch),
                onDragStart: () => handleDragStart(el),
                onDragMove: (node: Konva.Node) => handleDragMove(el, node),
                onDragEndNode: (node: Konva.Node) => handleDragEnd(el, node),
                nodeRef: registerNode(el.id),
              };
              switch (el.type) {
                case "text":
                  return (
                    <TextNode
                      key={el.id}
                      {...sharedProps}
                      element={el}
                      hidden={el.id === editingTextId}
                      onDblClick={() => onEditText(el)}
                    />
                  );
                case "shape":
                  return <ShapeNode key={el.id} {...sharedProps} element={el} />;
                case "image":
                  return <ImageNode key={el.id} {...sharedProps} element={el} />;
                default:
                  return <MiscNode key={el.id} {...sharedProps} element={el} />;
              }
            })}
            {/* smart guides */}
            {guides.verticals.map((x) => (
              <KonvaLine
                key={`v${x}`}
                points={[x, -4000 / camera.zoom, x, doc.height + 4000 / camera.zoom]}
                stroke={GUIDE_COLOR}
                strokeWidth={1 / camera.zoom}
                listening={false}
              />
            ))}
            {guides.horizontals.map((y) => (
              <KonvaLine
                key={`h${y}`}
                points={[-4000 / camera.zoom, y, doc.width + 4000 / camera.zoom, y]}
                stroke={GUIDE_COLOR}
                strokeWidth={1 / camera.zoom}
                listening={false}
              />
            ))}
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
      {/* marquee is DOM, not canvas — a second Konva layer would swallow pointer events */}
      {marquee && (
        <div
          className="ed-marquee"
          style={{ left: marquee.x, top: marquee.y, width: marquee.width, height: marquee.height }}
        />
      )}
    </div>
  );
}
