import type Konva from "konva";
import { Group, Layer, Rect, Stage } from "react-konva";
import type { Element as DocElement, SlidePage } from "@core/document";
import { ImageNode, MiscNode, ShapeNode, TextNode } from "./nodes";
import { entranceProgress } from "./entrance";

const noop = () => undefined;


function nodeFor(el: DocElement) {
  const props = {
    element: el,
    draggable: false,
    onSelect: noop,
    onChange: noop,
    onDragStart: noop,
    onDragMove: noop,
    onDragEndNode: noop,
  };
  switch (el.type) {
    case "text":
      return <TextNode {...props} element={el} />;
    case "shape":
      return <ShapeNode {...props} element={el} />;
    case "image":
      return <ImageNode {...props} element={el} />;
    default:
      return <MiscNode {...props} element={el} />;
  }
}

/**
 * A page rendered at a moment in playback time. Elements with entrance
 * animations are wrapped in transform groups computed from the clock;
 * typewriter slices text content progressively. Static pages cost the
 * same as PagePreview.
 */
export function AnimatedPage({
  page,
  width,
  docWidth,
  docHeight,
  timeMs,
  stageRef,
}: {
  page: SlidePage;
  width: number;
  docWidth: number;
  docHeight: number;
  /** Milliseconds since the page appeared. */
  timeMs: number;
  stageRef?: (stage: Konva.Stage | null) => void;
}) {
  const zoom = width / docWidth;
  const height = docHeight * zoom;

  return (
    <Stage ref={stageRef as never} width={width} height={height} listening={false} style={{ pointerEvents: "none" }}>
      <Layer scaleX={zoom} scaleY={zoom}>
        {page.backgroundGradient ? (
          <Rect
            x={0}
            y={0}
            width={docWidth}
            height={docHeight}
            fillLinearGradientStartPoint={{ x: 0, y: 0 }}
            fillLinearGradientEndPoint={{
              x: Math.cos((page.backgroundGradient.angle * Math.PI) / 180) * docWidth,
              y: Math.sin((page.backgroundGradient.angle * Math.PI) / 180) * docHeight,
            }}
            fillLinearGradientColorStops={[0, page.backgroundGradient.from, 1, page.backgroundGradient.to]}
          />
        ) : (
          <Rect x={0} y={0} width={docWidth} height={docHeight} fill={page.background} />
        )}
        {page.elements.map((el) => {
          if (!el.animation) return <Group key={el.id}>{nodeFor(el)}</Group>;
          const p = entranceProgress(el.animation, timeMs);
          if (p.opacity <= 0.01) return null;

          let renderEl = el;
          if (el.animation.type === "typewriter" && el.type === "text" && p.chars !== null) {
            const visible = Math.ceil(p.chars * el.content.length);
            renderEl = { ...el, content: el.content.slice(0, visible) };
          }

          const cx = el.x + el.width / 2;
          const cy = el.y + el.height / 2;
          const scaled = p.scale !== 1;
          return (
            <Group key={el.id} opacity={p.opacity} x={p.dx} y={p.dy}>
              {scaled ? (
                <Group x={cx} y={cy} scaleX={p.scale} scaleY={p.scale}>
                  <Group x={-cx} y={-cy}>{nodeFor(renderEl)}</Group>
                </Group>
              ) : (
                nodeFor(renderEl)
              )}
            </Group>
          );
        })}
      </Layer>
    </Stage>
  );
}
