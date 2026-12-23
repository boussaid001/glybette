import { describe, expect, it } from 'vitest'
import { rect, rectContainsPoint, rectIsEmpty, rectsIntersect, rectUnion } from './index'

describe('rectsIntersect', () => {
  it('detects overlapping rects', () => {
    expect(rectsIntersect(rect(0, 0, 10, 10), rect(5, 5, 10, 10))).toBe(true)
  })

  it('detects edge-touching rects as intersecting', () => {
    expect(rectsIntersect(rect(0, 0, 10, 10), rect(10, 0, 5, 5))).toBe(true)
  })

  it('rejects disjoint rects', () => {
    expect(rectsIntersect(rect(0, 0, 10, 10), rect(11, 0, 5, 5))).toBe(false)
    expect(rectsIntersect(rect(0, 0, 10, 10), rect(0, -20, 5, 5))).toBe(false)
  })
})

describe('rectContainsPoint', () => {
  it('contains interior and boundary points', () => {
    const r = rect(0, 0, 10, 10)
    expect(rectContainsPoint(r, { x: 5, y: 5 })).toBe(true)
    expect(rectContainsPoint(r, { x: 0, y: 0 })).toBe(true)
    expect(rectContainsPoint(r, { x: 10, y: 10 })).toBe(true)
  })

  it('rejects exterior points', () => {
    expect(rectContainsPoint(rect(0, 0, 10, 10), { x: 10.1, y: 5 })).toBe(false)
  })
})

describe('rectUnion', () => {
  it('is the smallest rect containing both inputs', () => {
    expect(rectUnion(rect(0, 0, 10, 10), rect(20, 20, 10, 10))).toEqual(
      rect(0, 0, 30, 30),
    )
  })

  it('is commutative', () => {
    const a = rect(-5, 3, 8, 2)
    const b = rect(1, -4, 6, 12)
    expect(rectUnion(a, b)).toEqual(rectUnion(b, a))
  })
})

describe('rectIsEmpty', () => {
  it('treats zero and negative area as empty', () => {
    expect(rectIsEmpty(rect(0, 0, 0, 10))).toBe(true)
    expect(rectIsEmpty(rect(0, 0, 10, 0))).toBe(true)
    expect(rectIsEmpty(rect(0, 0, 10, 10))).toBe(false)
  })
})
