import { Layer, Rect, Stage } from "react-konva";
import type Konva from "konva";
import type { SlidePage } from "@core/document";
import { ImageNode, MiscNode, ShapeNode, TextNode } from "./nodes";

const noop = () => undefined;

/**
 * Read-only render of a page at any width — used for filmstrip thumbnails,
 * layout previews and present mode. One Konva stage per instance; cheap at
 * thumbnail sizes, and present mode mounts only one at a time.
 */
export function PagePreview({
  page,
  width,
  docWidth,
  docHeight,
  stageRef,
  transparent = false,
}: {
  page: SlidePage;
  width: number;
  docWidth: number;
  docHeight: number;
  stageRef?: (stage: Konva.Stage | null) => void;
  /** Skip the artboard background — for transparent PNG export. */
  transparent?: boolean;
}) {
  const zoom = width / docWidth;
  const height = docHeight * zoom;
  return (
    <Stage ref={stageRef as never} width={width} height={height} listening={false} style={{ pointerEvents: "none" }}>
      <Layer scaleX={zoom} scaleY={zoom}>
        {!transparent && <BackgroundRect page={page} docWidth={docWidth} docHeight={docHeight} />}
        {page.elements.map((el) => {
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
              return <TextNode key={el.id} {...props} element={el} />;
            case "shape":
              return <ShapeNode key={el.id} {...props} element={el} />;
            case "image":
              return <ImageNode key={el.id} {...props} element={el} />;
            default:
              return <MiscNode key={el.id} {...props} element={el} />;
          }
        })}
      </Layer>
    </Stage>
  );
}


function BackgroundRect({
  page,
  docWidth,
  docHeight,
}: {
  page: SlidePage;
  docWidth: number;
  docHeight: number;
}) {
  if (page.backgroundGradient) {
    const rad = (page.backgroundGradient.angle * Math.PI) / 180;
    return (
      <Rect
        x={0}
        y={0}
        width={docWidth}
        height={docHeight}
        fillLinearGradientStartPoint={{ x: 0, y: 0 }}
        fillLinearGradientEndPoint={{ x: Math.cos(rad) * docWidth, y: Math.sin(rad) * docHeight }}
        fillLinearGradientColorStops={[0, page.backgroundGradient.from, 1, page.backgroundGradient.to]}
      />
    );
  }
  return <Rect x={0} y={0} width={docWidth} height={docHeight} fill={page.background} />;
}
