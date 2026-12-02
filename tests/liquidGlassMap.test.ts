import { describe, expect, it } from 'vitest'
import { MAX_RIM_SHIFT, glassSliceLayout, rimStrength } from '../src/components/layout/Navbar/liquidGlassMap'

describe('MAX_RIM_SHIFT', () => {
  it('stays inside the shortest island (45px mobile pill), so the rim never samples past the backdrop', () => {
    expect(MAX_RIM_SHIFT).toBeLessThan(45)
  })
})

describe('rimStrength', () => {
  it('is full at the edge and gone from the inner end of the bezel', () => {
    expect(rimStrength(0)).toBe(1)
    expect(rimStrength(1)).toBe(0)
    expect(rimStrength(1.5)).toBe(0)
  })

  it('falls steadily inward, steeply right at the rim', () => {
    const samples = Array.from({ length: 27 }, (_, px) => rimStrength(px / 26))
    samples.slice(1).forEach((value, index) => expect(value).toBeLessThanOrEqual(samples[index]))
    expect(rimStrength(1 / 26)).toBeLessThan(0.75)
    expect(rimStrength(5 / 26)).toBeLessThan(0.3)
  })
})

describe('glassSliceLayout', () => {
  it.each([
    ['full bar', 480, 50, 30, 25],
    ['compact bar', 250, 50, 30, 25],
    ['command orb', 50, 50, 25, 25],
    ['command menu', 540, 400, 30, 30],
    ['mobile pill', 180, 45, 30, 22.5],
  ])('keeps the corners inside the %s and covers every edge', (_name, width, height, radius, corner) => {
    const slices = glassSliceLayout(width, height, radius)

    expect(slices.topLeft).toEqual({ x: 0, y: 0, width: corner, height: corner })
    expect(slices.topRight).toEqual({ x: width - corner, y: 0, width: corner, height: corner })
    expect(slices.bottomLeft).toEqual({ x: 0, y: height - corner, width: corner, height: corner })
    expect(slices.bottomRight).toEqual({ x: width - corner, y: height - corner, width: corner, height: corner })

    // Edge strips overlap the corners by 1px on each side so no seam shows between tiles.
    const across = { x: corner - 1, width: width - 2 * corner + 2 }
    const down = { y: corner - 1, height: height - 2 * corner + 2 }
    expect(slices.top).toEqual({ ...across, y: 0, height: corner })
    expect(slices.bottom).toEqual({ ...across, y: height - corner, height: corner })
    expect(slices.left).toEqual({ ...down, x: 0, width: corner })
    expect(slices.right).toEqual({ ...down, x: width - corner, width: corner })
  })

  it('never produces negative sizes before the element has been measured', () => {
    for (const slice of Object.values(glassSliceLayout(0, 0, 30))) {
      expect(slice.width).toBeGreaterThanOrEqual(0)
      expect(slice.height).toBeGreaterThanOrEqual(0)
    }
  })
})
