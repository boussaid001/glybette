import { useEffect, useRef } from 'react'
import { Layer, Stage } from 'react-konva'
import type Konva from 'konva'
import { useResizeObserver } from '@shared/hooks'
import { useCameraStore } from './cameraStore'
import { GridLayer } from './GridLayer'

const ZOOM_INTENSITY = 0.0015

/**
 * The editor surface. Owns pointer input for camera movement: wheel zooms at
 * the cursor, dragging empty space pans. Element hit-testing and tools will
 * hook into the same input pipeline — camera gestures only win when no tool
 * claims the gesture first.
 */
export function EditorCanvas() {
  const { ref, size } = useResizeObserver<HTMLDivElement>()
  const camera = useCameraStore((state) => state.camera)
  const setViewport = useCameraStore((state) => state.setViewport)
  const pan = useCameraStore((state) => state.pan)
  const zoomAtPoint = useCameraStore((state) => state.zoomAtPoint)
  const panState = useRef<{ lastX: number; lastY: number } | null>(null)

  useEffect(() => {
    if (size.width > 0 && size.height > 0) setViewport(size.width, size.height)
  }, [size, setViewport])

  const handleWheel = (event: Konva.KonvaEventObject<WheelEvent>) => {
    event.evt.preventDefault()
    const stage = event.target.getStage()
    const pointer = stage?.getPointerPosition()
    if (!pointer) return
    zoomAtPoint(pointer, Math.exp(-event.evt.deltaY * ZOOM_INTENSITY))
  }

  const handlePointerDown = (event: Konva.KonvaEventObject<PointerEvent>) => {
    if (event.target !== event.target.getStage()) return
    const pointer = event.target.getStage()?.getPointerPosition()
    if (!pointer) return
    panState.current = { lastX: pointer.x, lastY: pointer.y }
  }

  const handlePointerMove = (event: Konva.KonvaEventObject<PointerEvent>) => {
    if (!panState.current) return
    const pointer = event.target.getStage()?.getPointerPosition()
    if (!pointer) return
    pan(pointer.x - panState.current.lastX, pointer.y - panState.current.lastY)
    panState.current = { lastX: pointer.x, lastY: pointer.y }
  }

  const endPan = () => {
    panState.current = null
  }

  // Konva applies a single affine transform to the scene layer:
  // screen = (world - center) * zoom + viewport/2
  const layerX = size.width / 2 - camera.centerX * camera.zoom
  const layerY = size.height / 2 - camera.centerY * camera.zoom

  return (
    <div ref={ref} className="editor-canvas">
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
          {/* Layer 1: static background — grid is screen-space, not world-space */}
          <Layer listening={false}>
            <GridLayer camera={camera} />
          </Layer>
          {/* Layer 2: the document scene. Elements mount here in Phase 1. */}
          <Layer x={layerX} y={layerY} scaleX={camera.zoom} scaleY={camera.zoom} />
          {/* Layer 3: overlay for ephemeral UI — selection, snap lines. Phase 1. */}
          <Layer listening={false} />
        </Stage>
      )}
    </div>
  )
}
