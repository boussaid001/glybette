import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import KonvaLib from "konva";
import { Ellipse, Image as KonvaImage, Line, Rect, RegularPolygon, Text, Group, Path , Star} from "react-konva";
import type Konva from "konva";
import { encodeQr } from "@core/document";
import type {
  ChartElement,
  Element,
  IconElement,
  ImageElement,
  LineElement,
  QrElement,
  ShapeElement,
  TableElement,
  TextElement,
  VideoElement,
} from "@core/document";
import { useImageEl } from "./useImageEl";
import { useVideoEl, useLayerPump } from "./useVideoEl";
import { ICON_PATHS } from "./icons";

/**
 * Uniform node architecture: every element is an outer Group carrying
 * position/rotation/drag/events, with an inner Group applying the visual
 * flip. Content draws in local coordinates (0,0)-(width,height), so all
 * element types share one transform/drag implementation.
 */
type NodeProps<E extends Element> = {
  element: E;
  draggable: boolean;
  onSelect: (shiftKey: boolean) => void;
  onChange: (patch: Partial<E>) => void;
  onDragStart: () => void;
  onDragMove: (node: Konva.Node) => void;
  onDragEndNode: (node: Konva.Node) => void;
  onDblClick?: () => void;
  nodeRef?: (node: Konva.Node | null) => void;
  hidden?: boolean;
};

function finishTransform<E extends Element>(node: Konva.Node, onChange: (patch: Partial<E>) => void) {
  const absX = Math.abs(node.scaleX());
  const absY = Math.abs(node.scaleY());
  node.scaleX(1);
  node.scaleY(1);
  onChange({
    x: Math.round(node.x()),
    y: Math.round(node.y()),
    width: Math.max(8, Math.round(node.width() * absX)),
    height: Math.max(8, Math.round(node.height() * absY)),
    rotation: node.rotation(),
  } as Partial<E>);
}

/** The shared outer shell — drag, select, transform, flip. */
function Shell<E extends Element>({
  element,
  draggable,
  onSelect,
  onChange,
  onDragStart,
  onDragMove,
  onDragEndNode,
  onDblClick,
  nodeRef,
  hidden,
  children,
  finishTransform: customFinish,
}: NodeProps<E> & {
  children: React.ReactNode;
  hitPlate?: boolean;
  finishTransform?: (node: Konva.Node, onChange: (patch: Partial<E>) => void) => void;
}) {
  const dbl = onDblClick ? { onDblClick, onDblTap: onDblClick } : {};
  return (
    <Group
      ref={nodeRef as never}
      x={element.x}
      y={element.y}
      width={element.width}
      height={element.height}
      rotation={element.rotation}
      opacity={element.opacity}
      visible={!hidden}
      draggable={draggable}
      listening={!element.locked}
      onClick={(e) => onSelect(e.evt.shiftKey)}
      onTap={() => onSelect(false)}
      onMouseEnter={(e) => {
        if (draggable && !element.locked) {
          const container = e.target.getStage()?.container();
          if (container) container.style.cursor = "move";
        }
      }}
      onMouseLeave={(e) => {
        const container = e.target.getStage()?.container();
        if (container) container.style.cursor = "";
      }}
      {...dbl}
      onDragStart={onDragStart}
      onDragMove={(e) => onDragMove(e.target)}
      onDragEnd={(e) => onDragEndNode(e.target)}
      onTransformEnd={(e) => (customFinish ?? finishTransform)(e.target, onChange)}
    >
      {/* transparent hit plate for sparse content (icons, lines) */}
      <Rect width={element.width} height={element.height} fill="rgba(0,0,0,0.001)" />
      <Group
        scaleX={element.flipX ? -1 : 1}
        scaleY={element.flipY ? -1 : 1}
        x={element.flipX ? element.width : 0}
        y={element.flipY ? element.height : 0}
        listening={false}
      >
        {children}
      </Group>
    </Group>
  );
}

/**
 * Canva text resizing: corner handles scale the whole visual — font size
 * and box together, so text behaves like an image; side handles change only
 * the width so the text rewraps in place with the font untouched. The
 * discriminator is symmetry: corner drags move both axes together.
 */
function makeTextFinisher(element: TextElement) {
  return (node: Konva.Node, onChange: (patch: Partial<TextElement>) => void) => {
    const absX = Math.abs(node.scaleX());
    const absY = Math.abs(node.scaleY());
    node.scaleX(1);
    node.scaleY(1);
    const base = {
      x: Math.round(node.x()),
      y: Math.round(node.y()),
      rotation: node.rotation(),
    };
    const moved = absX !== 1 || absY !== 1;
    const uniform = moved && Math.abs(absX - absY) / Math.max(absX, absY) < 0.25;
    if (uniform) {
      // corner scale — font scales with the box, exactly like photo scaling
      const scale = absY;
      onChange({
        ...base,
        width: Math.max(8, Math.round(node.width() * absX)),
        height: Math.max(8, Math.round(node.height() * absY)),
        fontSize: Math.max(4, Math.round(element.fontSize * scale)),
        // letterSpacing is absolute px so it scales; lineHeight is a ratio
        // of font size and needs no adjustment.
        ...(element.letterSpacing
          ? { letterSpacing: Math.round(element.letterSpacing * scale * 10) / 10 }
          : {}),
      } as Partial<TextElement>);
      return;
    }
    // side handle — rewrap: width changes, font metrics untouched
    onChange({
      ...base,
      width: Math.max(8, Math.round(node.width() * absX)),
      height: Math.max(8, Math.round(node.height() * absY)),
    } as Partial<TextElement>);
  };
}

export function TextNode(props: NodeProps<TextElement>) {
  const { element } = props;
  const content = element.uppercase ? element.content.toUpperCase() : element.content;
  let fontStyle = "normal";
  if (element.fontWeight >= 600 && element.italic) fontStyle = "italic bold";
  else if (element.fontWeight >= 600) fontStyle = "bold";
  else if (element.italic) fontStyle = "italic";
  const decorations = [
    element.underline ? "underline" : "",
    element.strikethrough ? "line-through" : "",
  ].filter(Boolean).join(" ");
  const effectProps: Record<string, unknown> = {};
  if (element.effect?.type === "shadow" || element.effect?.type === "lift") {
    effectProps.shadowColor = element.effect.color ?? "rgba(0,0,0,0.45)";
    effectProps.shadowBlur = element.effect.type === "lift" ? 18 : 8;
    effectProps.shadowOffsetY = element.effect.type === "lift" ? 10 : 4;
  } else if (element.effect?.type === "outline") {
    effectProps.stroke = element.effect.color ?? element.color;
    effectProps.strokeWidth = Math.max(1, element.fontSize / 28);
  } else if (element.effect?.type === "hollow") {
    effectProps.stroke = element.color;
    effectProps.strokeWidth = Math.max(1, element.fontSize / 30);
  }
  return (
    <Shell {...props} hitPlate finishTransform={makeTextFinisher(element)}>
      {element.effect?.type === "background" && (
        <Rect width={element.width} height={element.height} fill={element.effect.color ?? "#d7ff3f"} cornerRadius={10} />
      )}
      <Text
        text={content}
        width={element.width}
        height={element.height}
        fontSize={element.fontSize}
        fontFamily={element.fontFamily}
        fontStyle={fontStyle}
        fill={element.effect?.type === "hollow" ? "rgba(0,0,0,0)" : element.color}
        align={element.align}
        lineHeight={element.lineHeight}
        letterSpacing={element.letterSpacing ?? 0}
        {...(decorations ? { textDecoration: decorations } : {})}
        {...effectProps}
      />
    </Shell>
  );
}


/* ---- premium shape geometry ----
   polygons live in unit space and scale to the element box at render;
   curved kinds draw through sceneFunc paths in the same unit space. */
const UNIT_POLYS: Record<string, number[]> = {
  diamond: [0.5, 0, 1, 0.5, 0.5, 1, 0, 0.5],
  hexagon: [0.25, 0.02, 0.75, 0.02, 0.98, 0.5, 0.75, 0.98, 0.25, 0.98, 0.02, 0.5],
  pentagon: [0.5, 0.02, 0.98, 0.38, 0.79, 0.98, 0.21, 0.98, 0.02, 0.38],
  chevron: [0.35, 0.05, 0.95, 0.05, 0.95, 0.95, 0.35, 0.95, 0.05, 0.5],
  arrowblock: [0.02, 0.28, 0.6, 0.28, 0.6, 0.05, 0.98, 0.5, 0.6, 0.95, 0.6, 0.72, 0.02, 0.72],
  lightning: [0.58, 0.02, 0.2, 0.56, 0.46, 0.56, 0.36, 0.98, 0.82, 0.4, 0.54, 0.4],
  cross: [0.35, 0.02, 0.65, 0.02, 0.65, 0.35, 0.98, 0.35, 0.98, 0.65, 0.65, 0.65, 0.65, 0.98, 0.35, 0.98, 0.35, 0.65, 0.02, 0.65, 0.02, 0.35, 0.35, 0.35],
  parallelogram: [0.28, 0.02, 0.98, 0.02, 0.72, 0.98, 0.02, 0.98],
};

function scalePoints(unit: number[], w: number, h: number): number[] {
  return unit.map((v, i) => (i % 2 === 0 ? v * w : v * h));
}

type SceneCtx = {
  beginPath: () => void;
  moveTo: (x: number, y: number) => void;
  lineTo: (x: number, y: number) => void;
  bezierCurveTo: (a: number, b: number, c: number, d: number, e: number, f: number) => void;
  arc: (x: number, y: number, r: number, s: number, e: number, ccw?: boolean) => void;
  closePath: () => void;
  fillStrokeShape: (shape: unknown) => void;
};

function drawCurved(kind: string, w: number, h: number) {
  return (ctx: SceneCtx, shape: unknown) => {
    const u = (x: number) => x * w;
    const v = (y: number) => y * h;
    ctx.beginPath();
    if (kind === "heart") {
      ctx.moveTo(u(0.5), v(0.92));
      ctx.bezierCurveTo(u(0.08), v(0.6), u(0.0), v(0.34), u(0.14), v(0.16));
      ctx.bezierCurveTo(u(0.28), v(0.0), u(0.46), v(0.08), u(0.5), v(0.26));
      ctx.bezierCurveTo(u(0.54), v(0.08), u(0.72), v(0.0), u(0.86), v(0.16));
      ctx.bezierCurveTo(u(1.0), v(0.34), u(0.92), v(0.6), u(0.5), v(0.92));
    } else if (kind === "speech") {
      const r = Math.min(w, h) * 0.14;
      ctx.moveTo(u(0.02) + r, v(0.02));
      ctx.lineTo(u(0.98) - r, v(0.02));
      ctx.arc(u(0.98) - r, v(0.02) + r, r, -Math.PI / 2, 0);
      ctx.lineTo(u(0.98), v(0.74) - r);
      ctx.arc(u(0.98) - r, v(0.74) - r, r, 0, Math.PI / 2);
      ctx.lineTo(u(0.38), v(0.74));
      ctx.lineTo(u(0.2), v(0.98));
      ctx.lineTo(u(0.24), v(0.74));
      ctx.lineTo(u(0.02) + r, v(0.74));
      ctx.arc(u(0.02) + r, v(0.74) - r, r, Math.PI / 2, Math.PI);
      ctx.lineTo(u(0.02), v(0.02) + r);
      ctx.arc(u(0.02) + r, v(0.02) + r, r, Math.PI, Math.PI * 1.5);
    } else if (kind === "blob") {
      ctx.moveTo(u(0.5), v(0.04));
      ctx.bezierCurveTo(u(0.82), v(0.0), u(0.99), v(0.22), u(0.94), v(0.48));
      ctx.bezierCurveTo(u(0.9), v(0.74), u(0.74), v(0.96), u(0.48), v(0.94));
      ctx.bezierCurveTo(u(0.22), v(0.92), u(0.04), v(0.74), u(0.06), v(0.48));
      ctx.bezierCurveTo(u(0.08), v(0.22), u(0.2), v(0.08), u(0.5), v(0.04));
    } else if (kind === "ring") {
      ctx.arc(u(0.5), v(0.5), Math.min(w, h) * 0.48, 0, Math.PI * 2);
      ctx.moveTo(u(0.5) + Math.min(w, h) * 0.27, v(0.5));
      ctx.arc(u(0.5), v(0.5), Math.min(w, h) * 0.27, 0, Math.PI * 2, true);
    } else if (kind === "halfcircle") {
      ctx.moveTo(u(0.02), v(0.98));
      ctx.arc(u(0.5), v(0.98), w * 0.48, Math.PI, 0);
      ctx.lineTo(u(0.98), v(0.98));
      ctx.lineTo(u(0.02), v(0.98));
    }
    ctx.closePath();
    ctx.fillStrokeShape(shape);
  };
}

export function ShapeNode(props: NodeProps<ShapeElement>) {
  const { element } = props;
  const strokeProps =
    element.strokeWidth > 0
      ? { stroke: element.stroke, strokeWidth: element.strokeWidth }
      : {};
  return (
    <Shell {...props} hitPlate={element.shapeKind === "line"}>
      {element.shapeKind === "ellipse" && (
        <Ellipse
          x={element.width / 2}
          y={element.height / 2}
          radiusX={element.width / 2}
          radiusY={element.height / 2}
          fill={element.fill}
          {...strokeProps}
        />
      )}
      {element.shapeKind === "triangle" && (
        <RegularPolygon
          x={element.width / 2}
          y={element.height / 2}
          sides={3}
          radius={Math.min(element.width, element.height) / 2}
          fill={element.fill}
          {...strokeProps}
        />
      )}
      {element.shapeKind === "line" && (
        <Line
          points={[0, element.height / 2, element.width, element.height / 2]}
          stroke={element.fill}
          strokeWidth={Math.max(2, element.strokeWidth || element.height)}
          lineCap="round"
          hitStrokeWidth={16}
        />
      )}
      {element.shapeKind === "rect" && (
        <Rect
          width={element.width}
          height={element.height}
          cornerRadius={element.cornerRadius}
          fill={element.fill}
          {...strokeProps}
        />
      )}
      {element.shapeKind === "star" && (
        <Star
          x={element.width / 2}
          y={element.height / 2}
          numPoints={5}
          innerRadius={Math.min(element.width, element.height) * 0.24}
          outerRadius={Math.min(element.width, element.height) / 2}
          fill={element.fill}
          {...strokeProps}
        />
      )}
      {element.shapeKind === "burst" && (
        <Star
          x={element.width / 2}
          y={element.height / 2}
          numPoints={16}
          innerRadius={Math.min(element.width, element.height) * 0.38}
          outerRadius={Math.min(element.width, element.height) / 2}
          fill={element.fill}
          {...strokeProps}
        />
      )}
      {element.shapeKind! in UNIT_POLYS && (
        <Line
          points={scalePoints(UNIT_POLYS[element.shapeKind]!, element.width, element.height)}
          closed
          fill={element.fill}
          {...strokeProps}
        />
      )}
      {["heart", "speech", "blob", "ring", "halfcircle"].includes(element.shapeKind) && (
        <Line
          points={[]}
          sceneFunc={drawCurved(element.shapeKind, element.width, element.height) as never}
          fill={element.fill}
          {...strokeProps}
        />
      )}
    </Shell>
  );
}

export function ImageNode(props: NodeProps<ImageElement>) {
  const { element } = props;
  const img = useImageEl(element.src);
  const imageRef = useRef<Konva.Image>(null);

  const hasEffects =
    (element.filter && element.filter !== "none") ||
    (element.adjust &&
      (element.adjust.brightness !== 0 ||
        element.adjust.contrast !== 0 ||
        element.adjust.saturation !== 0 ||
        element.adjust.blur !== 0));

  // pixel filters require cache() — re-cache whenever inputs change
  useEffect(() => {
    const node = imageRef.current;
    if (!node) return;
    if (hasEffects && img) {
      node.cache();
    } else {
      node.clearCache();
    }
  }, [hasEffects, img, element.filter, element.adjust, element.width, element.height]);

  if (!img) {
    return (
      <Shell {...props}>
        <Rect width={element.width} height={element.height} fill="#e4e4e7" cornerRadius={8} />
      </Shell>
    );
  }
  const cropProps: { crop?: { x: number; y: number; width: number; height: number } } = {};
  if (element.crop) {
    cropProps.crop = { ...element.crop };
  } else if (element.fit === "cover") {
    const targetRatio = element.width / element.height;
    const srcRatio = img.width / img.height;
    if (srcRatio > targetRatio) {
      const cw = img.height * targetRatio;
      cropProps.crop = { x: (img.width - cw) / 2, y: 0, width: cw, height: img.height };
    } else {
      const ch = img.width / targetRatio;
      cropProps.crop = { x: 0, y: (img.height - ch) / 2, width: img.width, height: ch };
    }
  }

  const filterList: unknown[] = [];
  const filterProps: Record<string, number> = {};
  if (element.filter === "grayscale") filterList.push(KonvaLib.Filters.Grayscale);
  else if (element.filter === "sepia") filterList.push(KonvaLib.Filters.Sepia);
  else if (element.filter === "vintage") {
    filterList.push(KonvaLib.Filters.Sepia, KonvaLib.Filters.Contrast);
    filterProps.contrast = -8;
  } else if (element.filter === "dramatic") {
    filterList.push(KonvaLib.Filters.Contrast, KonvaLib.Filters.HSL);
    filterProps.contrast = 22;
    filterProps.saturation = 1.5;
  } else if (element.filter === "warm" || element.filter === "cool") {
    filterList.push(KonvaLib.Filters.HSL);
    filterProps.hue = element.filter === "warm" ? 12 : -12;
    filterProps.saturation = 0.6;
  }
  if (element.adjust) {
    const { brightness, contrast, saturation, blur } = element.adjust;
    if (brightness !== 0) {
      filterList.push(KonvaLib.Filters.Brighten);
      filterProps.brightness = brightness / 100;
    }
    if (contrast !== 0) {
      filterList.push(KonvaLib.Filters.Contrast);
      filterProps.contrast = contrast + (filterProps.contrast ?? 0);
    }
    if (saturation !== 0) {
      filterList.push(KonvaLib.Filters.HSL);
      filterProps.saturation = saturation / 50 + (filterProps.saturation ?? 0);
    }
    if (blur !== 0) {
      filterList.push(KonvaLib.Filters.Blur);
      filterProps.blurRadius = blur / 4;
    }
  }

  const image = (
    <KonvaImage
      ref={imageRef}
      image={img}
      width={element.width}
      height={element.height}
      {...cropProps}
      {...(filterList.length ? { filters: filterList as never[], ...filterProps } : {})}
    />
  );

  // frames clip via a group clipFunc — circle uses the small axis
  if (element.frame && element.frame !== "none") {
    const r = element.frame === "rounded" ? Math.min(element.width, element.height) * 0.16 : 0;
    return (
      <Shell {...props}>
        <Group
          clipFunc={(ctx) => {
            if (element.frame === "circle") {
              ctx.beginPath();
              ctx.ellipse(element.width / 2, element.height / 2, element.width / 2, element.height / 2, 0, 0, Math.PI * 2);
              ctx.closePath();
            } else if (element.frame === "diamond") {
              ctx.beginPath();
              ctx.moveTo(element.width / 2, 0);
              ctx.lineTo(element.width, element.height / 2);
              ctx.lineTo(element.width / 2, element.height);
              ctx.lineTo(0, element.height / 2);
              ctx.closePath();
            } else {
              ctx.beginPath();
              const w = element.width, h = element.height;
              ctx.moveTo(r, 0);
              ctx.lineTo(w - r, 0);
              ctx.quadraticCurveTo(w, 0, w, r);
              ctx.lineTo(w, h - r);
              ctx.quadraticCurveTo(w, h, w - r, h);
              ctx.lineTo(r, h);
              ctx.quadraticCurveTo(0, h, 0, h - r);
              ctx.lineTo(0, r);
              ctx.quadraticCurveTo(0, 0, r, 0);
              ctx.closePath();
            }
          }}
        >
          {image}
        </Group>
      </Shell>
    );
  }

  return (
    <Shell {...props}>
      {image}
    </Shell>
  );
}

/* ---- extended element types ---- */

export function MiscNode(props: NodeProps<Exclude<Element, TextElement | ShapeElement | ImageElement>>) {
  switch (props.element.type) {
    case "icon":
      return <IconNode {...props} element={props.element} />;
    case "line":
      return <RichLineNode {...props} element={props.element} />;
    case "table":
      return <TableNode {...props} element={props.element} />;
    case "chart":
      return <ChartNode {...props} element={props.element} />;
    case "qr":
      return <QrNode {...props} element={props.element} />;
    case "video":
      return <VideoNode {...props} element={props.element} />;
    default:
      return null;
  }
}

function IconNode(props: NodeProps<IconElement>) {
  const { element } = props;
  if (element.svg) return <ExternalIconNode {...props} />;
  const path = ICON_PATHS[element.icon] ?? ICON_PATHS["star"]!;
  const scale = Math.min(element.width, element.height) / 24;
  return (
    <Shell {...props} hitPlate>
      <Group scaleX={scale} scaleY={scale}>
        <Path data={path} stroke={element.color} strokeWidth={2} lineCap="round" lineJoin="round" />
      </Group>
    </Shell>
  );
}

/** Recolors iconify svg markup and rasterizes it through the image cache —
 *  vector source means any export resolution stays crisp. */
function ExternalIconNode(props: NodeProps<IconElement>) {
  const { element } = props;
  const recolored = useMemo(() => {
    let svg = element.svg ?? "";
    // multicolor artwork (noto, fluent, openmoji…) keeps its palette —
    // flattening an illustration to one fill destroys it. monochrome sets
    // ride currentColor or a single hard fill, both safe to tint
    const fills = new Set(svg.match(/fill="#[0-9a-fA-F]{3,8}"/g) ?? []);
    const monochrome = fills.size <= 1;
    svg = svg.replaceAll("currentColor", element.color);
    if (monochrome && element.color) {
      svg = svg.replace(/fill="#[0-9a-fA-F]{3,8}"/g, `fill="${element.color}"`);
    }
    return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
  }, [element.svg, element.color]);
  const img = useImageEl(recolored);
  return (
    <Shell {...props} hitPlate>
      {img && <KonvaImage image={img} width={element.width} height={element.height} listening={false} />}
    </Shell>
  );
}

/** Video on canvas — the html element feeds Konva.Image; a raf pump redraws
 *  the layer while playing so frames advance. Paused shows the current frame. */
function VideoNode(props: NodeProps<VideoElement>) {
  const { element } = props;
  const video = useVideoEl(element.src);
  const [konvaNode, setKonvaNode] = useState<{ getLayer(): import("konva/lib/Layer").Layer | null } | null>(null);
  const playing = Boolean(element.playing);

  useEffect(() => {
    if (!video) return;
    video.muted = element.muted !== false; // silent by default — canvas is a visual medium
    video.loop = Boolean(element.loop) && element.trimEnd == null;
    video.playbackRate = element.playbackRate ?? 1;
    if (playing) void video.play().catch(() => undefined);
    else video.pause();
  }, [video, playing, element.muted, element.loop, element.playbackRate, element.trimEnd]);

  // trim enforcement — native loop covers the untrimmed case, but a trimmed
  // clip loops inside its window, which the loop attribute cannot express
  useEffect(() => {
    if (!video) return;
    const start = element.trimStart ?? 0;
    const end = element.trimEnd;
    if (!start && end == null) return;
    const clamp = () => {
      if (video.currentTime < start - 0.05 || (end != null && video.currentTime >= end)) {
        video.currentTime = start;
      }
    };
    video.addEventListener("timeupdate", clamp);
    if (video.currentTime < start) video.currentTime = start;
    return () => video.removeEventListener("timeupdate", clamp);
  }, [video, element.trimStart, element.trimEnd]);

  const getNode = useCallback(() => konvaNode, [konvaNode]);
  useLayerPump(playing && Boolean(video), getNode);

  // cover-fit crop math mirrors image rendering so videos frame consistently
  let drawW = element.width;
  let drawH = element.height;
  let dx = 0;
  let dy = 0;
  if (video && video.videoWidth > 0) {
    const scale = Math.max(element.width / video.videoWidth, element.height / video.videoHeight);
    drawW = video.videoWidth * scale;
    drawH = video.videoHeight * scale;
    dx = (element.width - drawW) / 2;
    dy = (element.height - drawH) / 2;
  }
  return (
    <Shell {...props} hitPlate>
      <Group clipX={0} clipY={0} clipWidth={element.width} clipHeight={element.height}>
        {video && (
          <KonvaImage
            ref={(n) => setKonvaNode((cur) => cur ?? (n as never))}
            image={video}
            x={dx}
            y={dy}
            width={drawW}
            height={drawH}
            listening={false}
          />
        )}
      </Group>
    </Shell>
  );
}

function RichLineNode(props: NodeProps<LineElement>) {
  const { element } = props;
  const midY = element.height / 2;
  const w = element.width;
  const arrowLen = Math.max(14, element.strokeWidth * 4);
  return (
    <Shell {...props} hitPlate>
      <Line
        points={element.tension ? [0, midY, w / 2, midY - element.height / 2, w, midY] : [0, midY, w, midY]}
        tension={element.tension ? 0.5 : 0}
        stroke={element.stroke}
        strokeWidth={element.strokeWidth}
        {...(element.dash ? { dash: [element.strokeWidth * 3, element.strokeWidth * 2] } : {})}
        lineCap="round"
        hitStrokeWidth={18}
      />
      {element.arrowEnd && (
        <Line
          points={[w - arrowLen, midY - arrowLen * 0.6, w, midY, w - arrowLen, midY + arrowLen * 0.6]}
          stroke={element.stroke}
          strokeWidth={element.strokeWidth}
          lineCap="round"
          lineJoin="round"
        />
      )}
      {element.arrowStart && (
        <Line
          points={[arrowLen, midY - arrowLen * 0.6, 0, midY, arrowLen, midY + arrowLen * 0.6]}
          stroke={element.stroke}
          strokeWidth={element.strokeWidth}
          lineCap="round"
          lineJoin="round"
        />
      )}
    </Shell>
  );
}

function TableNode(props: NodeProps<TableElement>) {
  const { element } = props;
  const rows = element.rows.length || 1;
  const cols = Math.max(1, ...element.rows.map((r) => r.length));
  const cellH = element.height / rows;
  const cellW = element.width / cols;
  return (
    <Shell {...props}>
      <Rect width={element.width} height={element.height} fill="#ffffff" stroke={element.borderColor} strokeWidth={1.5} cornerRadius={4} />
      {element.rows.map((row, ri) =>
        row.map((cell, ci) => (
          <Group key={`${ri}-${ci}`}>
            {ri === 0 && <Rect x={ci * cellW} y={0} width={cellW} height={cellH} fill={element.headerFill} />}
            {ci > 0 && <Line points={[ci * cellW, 0, ci * cellW, element.height]} stroke={element.borderColor} strokeWidth={1} />}
            {ri > 0 && <Line points={[0, ri * cellH, element.width, ri * cellH]} stroke={element.borderColor} strokeWidth={1} />}
            <Text
              x={ci * cellW + 10}
              y={ri * cellH + cellH / 2 - 9}
              width={cellW - 20}
              text={cell}
              fontSize={18}
              fontFamily="Inter"
              fill={element.textColor}
            />
          </Group>
        )),
      )}
    </Shell>
  );
}

function ChartNode(props: NodeProps<ChartElement>) {
  return (
    <Shell {...props} hitPlate>
      <ChartBody element={props.element} />
    </Shell>
  );
}

/** Pure Konva chart rendering — no libs, exports perfectly. */
function ChartBody({ element }: { element: ChartElement }) {
  const { width: w, height: h, values, colors } = element;
  const pad = 8;
  if (element.chartType === "pie" || element.chartType === "donut") {
    const total = values.reduce((a, b) => a + b, 0) || 1;
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) / 2 - pad;
    const inner = element.chartType === "donut" ? radius * 0.55 : 0;
    let angle = -Math.PI / 2;
    const paths: React.ReactNode[] = [];
    values.forEach((v, i) => {
      const sweep = (v / total) * Math.PI * 2;
      const large = sweep > Math.PI ? 1 : 0;
      const x1 = cx + radius * Math.cos(angle);
      const y1 = cy + radius * Math.sin(angle);
      const x2 = cx + radius * Math.cos(angle + sweep);
      const y2 = cy + radius * Math.sin(angle + sweep);
      let d: string;
      if (inner > 0) {
        const ix1 = cx + inner * Math.cos(angle + sweep);
        const iy1 = cy + inner * Math.sin(angle + sweep);
        const ix2 = cx + inner * Math.cos(angle);
        const iy2 = cy + inner * Math.sin(angle);
        d = `M ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} L ${ix1} ${iy1} A ${inner} ${inner} 0 ${large} 0 ${ix2} ${iy2} Z`;
      } else {
        d = `M ${cx} ${cy} L ${x1} ${y1} A ${radius} ${radius} 0 ${large} 1 ${x2} ${y2} Z`;
      }
      angle += sweep;
      paths.push(<Path key={i} data={d} fill={colors[i % colors.length] ?? "#8b5cf6"} />);
    });
    return <>{paths}</>;
  }
  const max = Math.max(1, ...values);
  if (element.chartType === "line") {
    const step = (w - pad * 2) / Math.max(1, values.length - 1);
    const points = values.flatMap((v, i) => [pad + i * step, h - pad - (v / max) * (h - pad * 2)]);
    return (
      <>
        <Line points={points} stroke={colors[0] ?? "#8b5cf6"} strokeWidth={6} lineCap="round" lineJoin="round" tension={0.35} />
        {values.map((v, i) => (
          <Ellipse
            key={i}
            x={pad + i * step}
            y={h - pad - (v / max) * (h - pad * 2)}
            radiusX={7}
            radiusY={7}
            fill="#ffffff"
            stroke={colors[0] ?? "#8b5cf6"}
            strokeWidth={4}
          />
        ))}
      </>
    );
  }
  if (element.chartType === "barh") {
    const barH = (h - pad * 2) / Math.max(1, values.length);
    return (
      <>
        {values.map((v, i) => (
          <Rect
            key={i}
            x={pad}
            y={pad + i * barH + barH * 0.15}
            width={(v / max) * (w - pad * 2)}
            height={barH * 0.7}
            fill={colors[i % colors.length] ?? "#8b5cf6"}
            cornerRadius={6}
          />
        ))}
      </>
    );
  }
  if (element.chartType === "area") {
    const step = (w - pad * 2) / Math.max(1, values.length - 1);
    const pts = values.map((v, i) => [pad + i * step, h - pad - (v / max) * (h - pad * 2)] as const);
    const linePts = pts.flatMap(([x, y]) => [x, y]);
    const fillPts = [...linePts, pts[pts.length - 1]![0], h - pad, pts[0]![0], h - pad];
    return (
      <>
        <Line points={fillPts} closed fill={colors[0] ?? "#8b5cf6"} opacity={0.22} tension={0.35} />
        <Line points={linePts} stroke={colors[0] ?? "#8b5cf6"} strokeWidth={6} lineCap="round" lineJoin="round" tension={0.35} />
      </>
    );
  }
  if (element.chartType === "progress" || element.chartType === "gauge") {
    const pct = Math.max(0, Math.min(100, values[0] ?? 0)) / 100;
    const cx = w / 2;
    const cy = element.chartType === "gauge" ? h - pad : h / 2;
    const radius = Math.min(w, element.chartType === "gauge" ? h * 2 : h) / 2 - pad;
    const thick = radius * 0.3;
    const start = element.chartType === "gauge" ? Math.PI : -Math.PI / 2;
    const span = element.chartType === "gauge" ? Math.PI : Math.PI * 2;
    const arc = (frac: number, r: number) => {
      const a2 = start + span * frac;
      const x1 = cx + r * Math.cos(start);
      const y1 = cy + r * Math.sin(start);
      const x2 = cx + r * Math.cos(a2);
      const y2 = cy + r * Math.sin(a2);
      const large = span * frac > Math.PI ? 1 : 0;
      return `M ${x1} ${y1} A ${r} ${r} 0 ${large} 1 ${x2} ${y2}`;
    };
    return (
      <>
        <Path data={arc(1, radius)} stroke={colors[1] ?? "#e4e4e8"} strokeWidth={thick} lineCap="round" />
        {pct > 0.005 && <Path data={arc(pct, radius)} stroke={colors[0] ?? "#8b5cf6"} strokeWidth={thick} lineCap="round" />}
      </>
    );
  }
  if (element.chartType === "radar") {
    const n = Math.max(3, values.length);
    const cx = w / 2;
    const cy = h / 2;
    const radius = Math.min(w, h) / 2 - pad * 2;
    const pt = (i: number, frac: number) => {
      const a = -Math.PI / 2 + (i / n) * Math.PI * 2;
      return [cx + radius * frac * Math.cos(a), cy + radius * frac * Math.sin(a)] as const;
    };
    const rings = [0.33, 0.66, 1];
    const dataPts = values.flatMap((v, i) => pt(i, Math.min(1, v / max)));
    return (
      <>
        {rings.map((f, ri) => (
          <Line key={`ring${ri}`} points={Array.from({ length: n }, (_, i) => pt(i, f)).flatMap(([x, y]) => [x, y])} closed stroke={colors[1] ?? "#e4e4e8"} strokeWidth={1.5} />
        ))}
        {Array.from({ length: n }, (_, i) => {
          const [x2, y2] = pt(i, 1);
          return <Line key={`axis${i}`} points={[cx, cy, x2, y2]} stroke={colors[1] ?? "#e4e4e8"} strokeWidth={1.5} />;
        })}
        <Line points={dataPts} closed fill={colors[0] ?? "#8b5cf6"} opacity={0.28} />
        <Line points={dataPts} closed stroke={colors[0] ?? "#8b5cf6"} strokeWidth={4} lineJoin="round" />
      </>
    );
  }
  if (element.chartType === "funnel") {
    const rows = values.length;
    const rowH = (h - pad * 2) / Math.max(1, rows);
    return (
      <>
        {values.map((v, i) => {
          const topF = (values[i - 1] ?? v) / max;
          const botF = v / max;
          const y0 = pad + i * rowH + 3;
          const y1 = pad + (i + 1) * rowH - 3;
          const cx = w / 2;
          const half = (w - pad * 2) / 2;
          const pts = [
            cx - half * topF, y0,
            cx + half * topF, y0,
            cx + half * botF, y1,
            cx - half * botF, y1,
          ];
          return <Line key={i} points={pts} closed fill={colors[i % colors.length] ?? "#8b5cf6"} />;
        })}
      </>
    );
  }
  const barW = (w - pad * 2) / Math.max(1, values.length);
  return (
    <>
      {values.map((v, i) => {
        const bh = (v / max) * (h - pad * 2);
        return (
          <Rect
            key={i}
            x={pad + i * barW + barW * 0.15}
            y={h - pad - bh}
            width={barW * 0.7}
            height={bh}
            fill={colors[i % colors.length] ?? "#8b5cf6"}
            cornerRadius={6}
          />
        );
      })}
    </>
  );
}

function QrNode(props: NodeProps<QrElement>) {
  const { element } = props;
  const modules = encodeQr(element.content);
  const size = modules.length;
  const cell = Math.min(element.width, element.height) / size;
  return (
    <Shell {...props}>
      <Rect width={element.width} height={element.height} fill={element.background} cornerRadius={4} />
      {modules.flatMap((row, ri) =>
        row.map((filled, ci) =>
          filled ? (
            <Rect key={`${ri}-${ci}`} x={ci * cell} y={ri * cell} width={Math.ceil(cell)} height={Math.ceil(cell)} fill={element.foreground} />
          ) : null,
        ),
      )}
    </Shell>
  );
}

/**
 * Real QR encoding lands with the `qrcode` lib in Phase E — until then this
 * deterministic content-derived matrix keeps the type renderable.
 */
