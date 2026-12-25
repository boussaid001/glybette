import { Ellipse, Image as KonvaImage, Line, Rect, RegularPolygon, Text } from "react-konva";
import type Konva from "konva";
import type { Element, ImageElement, ShapeElement, TextElement } from "@core/document";
import { useImageEl } from "./useImageEl";

type NodeProps<E extends Element> = {
  element: E;
  draggable: boolean;
  onSelect: () => void;
  onChange: (patch: Partial<E>) => void;
  onDblClick?: () => void;
  nodeRef?: (node: Konva.Node | null) => void;
};

/**
 * Props shared by every node. Optional event handlers are only spread in
 * when defined — exactOptionalPropertyTypes forbids passing undefined.
 */
function commonProps<E extends Element>(
  element: E,
  draggable: boolean,
  onSelect: () => void,
  onChange: (patch: Partial<E>) => void,
  onDblClick: (() => void) | undefined,
) {
  const dbl = onDblClick ? { onDblClick, onDblTap: onDblClick } : {};
  return {
    x: element.x,
    y: element.y,
    rotation: element.rotation,
    opacity: element.opacity,
    draggable,
    onClick: onSelect,
    onTap: onSelect,
    ...dbl,
    onDragEnd: (e: Konva.KonvaEventObject<DragEvent>) =>
      onChange({ x: e.target.x(), y: e.target.y() } as Partial<E>),
    onTransformEnd: (e: Konva.KonvaEventObject<Event>) => {
      const node = e.target;
      const scaleX = node.scaleX();
      const scaleY = node.scaleY();
      node.scaleX(1);
      node.scaleY(1);
      onChange({
        x: node.x(),
        y: node.y(),
        width: Math.max(8, node.width() * scaleX),
        height: Math.max(8, node.height() * scaleY),
        rotation: node.rotation(),
      } as Partial<E>);
    },
  };
}

export function TextNode({ element, draggable, onSelect, onChange, onDblClick, nodeRef }: NodeProps<TextElement>) {
  return (
    <Text
      ref={nodeRef as never}
      text={element.content}
      width={element.width}
      height={element.height}
      fontSize={element.fontSize}
      fontFamily={element.fontFamily}
      fontStyle={element.fontWeight >= 600 ? "bold" : "normal"}
      fill={element.color}
      align={element.align}
      lineHeight={element.lineHeight}
      {...commonProps(element, draggable, onSelect, onChange, onDblClick)}
    />
  );
}

export function ShapeNode({ element, draggable, onSelect, onChange, nodeRef }: NodeProps<ShapeElement>) {
  const shared = commonProps(element, draggable, onSelect, onChange, undefined);
  const strokeProps =
    element.strokeWidth > 0
      ? { stroke: element.stroke, strokeWidth: element.strokeWidth }
      : {};
  // Centered Konva shapes use offset so x/y stay top-left like every other
  // element — the transformer and drag math then behave uniformly.
  switch (element.shapeKind) {
    case "ellipse":
      // Ellipse geometry is centered on its origin; a negative offset of
      // half the box moves x/y back to the visual top-left corner so drag
      // and transform math stays uniform with every other element.
      return (
        <Ellipse
          ref={nodeRef as never}
          radiusX={element.width / 2}
          radiusY={element.height / 2}
          offsetX={-element.width / 2}
          offsetY={-element.height / 2}
          fill={element.fill}
          {...strokeProps}
          {...shared}
        />
      );
    case "triangle":
      return (
        <RegularPolygon
          ref={nodeRef as never}
          sides={3}
          radius={Math.min(element.width, element.height) / 2}
          offsetX={-element.width / 2}
          offsetY={-element.height / 2}
          fill={element.fill}
          {...strokeProps}
          {...shared}
        />
      );
    case "line":
      return (
        <Line
          ref={nodeRef as never}
          points={[0, 0, element.width, 0]}
          {...shared}
          stroke={element.fill}
          strokeWidth={Math.max(2, element.strokeWidth || element.height)}
          lineCap="round"
          hitStrokeWidth={16}
        />
      );
    default:
      return (
        <Rect
          ref={nodeRef as never}
          width={element.width}
          height={element.height}
          cornerRadius={element.cornerRadius}
          fill={element.fill}
          {...strokeProps}
          {...shared}
        />
      );
  }
}

export function ImageNode({ element, draggable, onSelect, onChange, nodeRef }: NodeProps<ImageElement>) {
  const img = useImageEl(element.src);
  if (!img) {
    // placeholder while the bitmap loads — keeps hit-testing stable
    return (
      <Rect
        ref={nodeRef as never}
        width={element.width}
        height={element.height}
        fill="#e4e4e7"
        cornerRadius={8}
        {...commonProps(element, draggable, onSelect, onChange, undefined)}
      />
    );
  }
  const cropProps: { crop?: { x: number; y: number; width: number; height: number } } = {};
  if (element.fit === "cover") {
    const targetRatio = element.width / element.height;
    const srcRatio = img.width / img.height;
    if (srcRatio > targetRatio) {
      const w = img.height * targetRatio;
      cropProps.crop = { x: (img.width - w) / 2, y: 0, width: w, height: img.height };
    } else {
      const h = img.width / targetRatio;
      cropProps.crop = { x: 0, y: (img.height - h) / 2, width: img.width, height: h };
    }
  }
  return (
    <KonvaImage
      ref={nodeRef as never}
      image={img}
      width={element.width}
      height={element.height}
      {...cropProps}
      {...commonProps(element, draggable, onSelect, onChange, undefined)}
    />
  );
}
