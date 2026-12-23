import { Shape } from 'react-konva'
import type { Camera } from '@core/camera'

const GRID_STEP_WORLD = 100
const MAJOR_STEP_EVERY = 5

/**
 * Infinite-canvas grid. Drawn in screen space inside a single sceneFunc so the
 * whole grid costs one canvas node regardless of viewport size. Lines are
 * derived from world coordinates, so they stay glued to the world while
 * panning and zooming.
 */
export function GridLayer({ camera }: { camera: Camera }) {
  return (
    <Shape
      listening={false}
      perfectDrawEnabled={false}
      sceneFunc={(ctx) => {
        const { centerX, centerY, zoom, viewportWidth, viewportHeight } = camera
        const step = GRID_STEP_WORLD * zoom

        // Hide the grid when zoomed out far enough that lines become noise.
        if (step < 8) return

        const worldLeft = centerX - viewportWidth / 2 / zoom
        const worldRight = centerX + viewportWidth / 2 / zoom
        const worldTop = centerY - viewportHeight / 2 / zoom
        const worldBottom = centerY + viewportHeight / 2 / zoom

        const toScreenX = (worldX: number) => (worldX - centerX) * zoom + viewportWidth / 2
        const toScreenY = (worldY: number) => (worldY - centerY) * zoom + viewportHeight / 2

        const minor: number[][] = []
        const major: number[][] = []

        const firstX = Math.ceil(worldLeft / GRID_STEP_WORLD) * GRID_STEP_WORLD
        for (let worldX = firstX; worldX <= worldRight; worldX += GRID_STEP_WORLD) {
          const isMajor = Math.round(worldX / GRID_STEP_WORLD) % MAJOR_STEP_EVERY === 0
          ;(isMajor ? major : minor).push([toScreenX(worldX), 0, toScreenX(worldX), viewportHeight])
        }

        const firstY = Math.ceil(worldTop / GRID_STEP_WORLD) * GRID_STEP_WORLD
        for (let worldY = firstY; worldY <= worldBottom; worldY += GRID_STEP_WORLD) {
          const isMajor = Math.round(worldY / GRID_STEP_WORLD) % MAJOR_STEP_EVERY === 0
          ;(isMajor ? major : minor).push([0, toScreenY(worldY), viewportWidth, toScreenY(worldY)])
        }

        const strokeLines = (lines: number[][], style: string) => {
          if (lines.length === 0) return
          ctx.beginPath()
          for (const [x1, y1, x2, y2] of lines) {
            ctx.moveTo(x1 ?? 0, y1 ?? 0)
            ctx.lineTo(x2 ?? 0, y2 ?? 0)
          }
          ctx.strokeStyle = style
          ctx.lineWidth = 1
          ctx.stroke()
        }

        strokeLines(minor, 'rgba(255, 255, 255, 0.05)')
        strokeLines(major, 'rgba(255, 255, 255, 0.1)')
      }}
    />
  )
}
