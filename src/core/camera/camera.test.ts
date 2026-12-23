import { describe, expect, it } from 'vitest'
import {
  MAX_ZOOM,
  MIN_ZOOM,
  createCamera,
  panBy,
  screenToWorld,
  worldToScreen,
  zoomAt,
} from './index'

const camera = () => createCamera(800, 600)

describe('screenToWorld / worldToScreen', () => {
  it('round-trips any point at any zoom', () => {
    for (const zoom of [0.5, 1, 2.37, 8]) {
      const cam = { ...camera(), zoom, centerX: 123, centerY: -45 }
      const world = { x: 42.5, y: -17.25 }
      const roundTripped = screenToWorld(cam, worldToScreen(cam, world))
      expect(roundTripped.x).toBeCloseTo(world.x, 10)
      expect(roundTripped.y).toBeCloseTo(world.y, 10)
    }
  })

  it('maps the viewport center to the camera center', () => {
    const cam = { ...camera(), centerX: 100, centerY: 50 }
    expect(screenToWorld(cam, { x: 400, y: 300 })).toEqual({ x: 100, y: 50 })
  })
})

describe('panBy', () => {
  it('moves the world center opposite to the drag, scaled by zoom', () => {
    const cam = { ...camera(), zoom: 2 }
    const panned = panBy(cam, 100, 50)
    expect(panned.centerX).toBeCloseTo(-50)
    expect(panned.centerY).toBeCloseTo(-25)
  })

  it('panning keeps screen content glued to the pointer', () => {
    const cam = { ...camera(), zoom: 1.5, centerX: 30, centerY: 80 }
    const world = screenToWorld(cam, { x: 200, y: 150 })
    const panned = panBy(cam, 60, 30)
    const screenAfter = worldToScreen(panned, world)
    expect(screenAfter.x).toBeCloseTo(200 + 60)
    expect(screenAfter.y).toBeCloseTo(150 + 30)
  })
})

describe('zoomAt', () => {
  it('keeps the anchored world point fixed on screen', () => {
    const cam = { ...camera(), centerX: 500, centerY: -200 }
    const anchor = { x: 250, y: 410 }
    const worldBefore = screenToWorld(cam, anchor)
    const zoomed = zoomAt(cam, anchor, 1.5)
    const screenAfter = worldToScreen(zoomed, worldBefore)
    expect(screenAfter.x).toBeCloseTo(anchor.x, 8)
    expect(screenAfter.y).toBeCloseTo(anchor.y, 8)
  })

  it('zooms around the viewport center when anchored there', () => {
    const cam = camera()
    const zoomed = zoomAt(cam, { x: 400, y: 300 }, 2)
    expect(zoomed.zoom).toBe(2)
    expect(zoomed.centerX).toBeCloseTo(cam.centerX)
    expect(zoomed.centerY).toBeCloseTo(cam.centerY)
  })

  it('clamps zoom to the allowed range', () => {
    const cam = camera()
    expect(zoomAt(cam, { x: 0, y: 0 }, 1000).zoom).toBe(MAX_ZOOM)
    expect(zoomAt(cam, { x: 0, y: 0 }, 0.00001).zoom).toBe(MIN_ZOOM)
  })

  it('returns the same camera when already at a zoom bound', () => {
    const cam = { ...camera(), zoom: MAX_ZOOM }
    expect(zoomAt(cam, { x: 100, y: 100 }, 2)).toBe(cam)
  })
})
