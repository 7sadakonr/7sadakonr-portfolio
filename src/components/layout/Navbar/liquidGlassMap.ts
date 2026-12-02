/** Chromium-only gate: SVG filters inside backdrop-filter are only honoured there. */
export function supportsLiquidRefraction(): boolean {
  if (typeof navigator === 'undefined' || typeof CSS === 'undefined') return false
  // navigator.userAgentData only exists in secure contexts (not on http://<LAN-ip>),
  // so fall back to the user agent: Chrome / Chromium / Edge / Brave, never iOS browsers.
  const ua = navigator.userAgent
  const chromium = 'userAgentData' in navigator || (/\b(?:Chrome|Chromium|Edg)\//.test(ua) && !/\b(?:CriOS|EdgiOS|FxiOS|OPiOS)\b/.test(ua) && !/iPhone|iPad|iPod/.test(ua))
  return chromium && !!CSS.supports?.('backdrop-filter', 'url(#x)')
}

/** Displacement scale for the glass filter. */
export const REFRACTION_SCALE = 117

const NEUTRAL = 128
// Channel offset from neutral at the very edge.
const PEAK = 96
/**
 * Furthest (px) the outermost rim pixel pulls its colour from. Kept under the shortest island height (45px),
 * otherwise the rim samples outside the backdrop and smears into lines along the edge.
 */
export const MAX_RIM_SHIFT = (PEAK / 255) * REFRACTION_SCALE
const TILE = 128

/**
 * Bend strength (1 → 0) at `t`, the distance in from the edge as a fraction of the bezel.
 * A quick fall right at the rim plus a softer tail, so the edge mirrors the backdrop and the middle stays flat.
 * The fall is gentle enough that neighbouring rim pixels sample neighbouring colours, not skipped bands.
 */
export function rimStrength(t: number): number {
  if (t >= 1) return 0
  return 0.3 * Math.exp(-24 * t) + 0.7 * Math.exp(-5 * t)
}

export interface GlassSlice { x: number; y: number; width: number; height: number }
export const GLASS_SLICE_NAMES = ['top', 'right', 'bottom', 'left', 'topLeft', 'topRight', 'bottomRight', 'bottomLeft'] as const
export type GlassSliceName = (typeof GLASS_SLICE_NAMES)[number]

/**
 * Where each tile sits on a rounded rectangle, in element pixels. The bezel is as wide as the corner radius.
 * Edge strips come first and overlap the corners by 1px, so the corners paint over the join.
 */
export function glassSliceLayout(width: number, height: number, radius: number): Record<GlassSliceName, GlassSlice> {
  const r = Math.max(0, Math.min(radius, width / 2, height / 2))
  const right = Math.max(0, width - r)
  const bottom = Math.max(0, height - r)
  const inner = Math.max(0, r - 1)
  const across = Math.max(0, width - 2 * r + 2)
  const down = Math.max(0, height - 2 * r + 2)
  return {
    top: { x: inner, y: 0, width: across, height: r },
    right: { x: right, y: inner, width: r, height: down },
    bottom: { x: inner, y: bottom, width: across, height: r },
    left: { x: 0, y: inner, width: r, height: down },
    topLeft: { x: 0, y: 0, width: r, height: r },
    topRight: { x: right, y: 0, width: r, height: r },
    bottomRight: { x: right, y: bottom, width: r, height: r },
    bottomLeft: { x: 0, y: bottom, width: r, height: r },
  }
}

/** Offset vector (in units of bend strength) for one tile pixel. Positive pulls from further right / further down. */
type Bend = (x: number, y: number) => readonly [number, number]

function drawTile(width: number, height: number, bend: Bend): string | null {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const img = ctx.createImageData(width, height)
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4
      const [dx, dy] = bend(x + 0.5, y + 0.5)
      img.data[i] = Math.round(NEUTRAL + PEAK * dx)
      img.data[i + 1] = Math.round(NEUTRAL + PEAK * dy)
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return canvas.toDataURL()
}

/** Radial bend around the arc centre (cx, cy) of one corner tile; neutral outside the arc. */
const corner = (cx: number, cy: number): Bend => (x, y) => {
  const distance = Math.hypot(cx - x, cy - y)
  if (distance > TILE || distance === 0) return [0, 0]
  const strength = rimStrength((TILE - distance) / TILE)
  return [(strength * (cx - x)) / distance, (strength * (cy - y)) / distance]
}

export type GlassTiles = Record<GlassSliceName, string>

let cached: GlassTiles | null = null

/**
 * The eight displacement tiles of the glass rim. Every edge samples inward, which reads as the backdrop
 * reflected along the rim. Tiles are stretched to their slice, so one set fits every element size.
 */
export function createGlassTiles(): GlassTiles | null {
  if (cached) return cached
  if (typeof document === 'undefined') return null
  const depth = (position: number) => rimStrength(position / TILE)
  const specs: Record<GlassSliceName, [number, number, Bend]> = {
    top: [1, TILE, (_x, y) => [0, depth(y)]],
    right: [TILE, 1, x => [-depth(TILE - x), 0]],
    bottom: [1, TILE, (_x, y) => [0, -depth(TILE - y)]],
    left: [TILE, 1, x => [depth(x), 0]],
    topLeft: [TILE, TILE, corner(TILE, TILE)],
    topRight: [TILE, TILE, corner(0, TILE)],
    bottomRight: [TILE, TILE, corner(0, 0)],
    bottomLeft: [TILE, TILE, corner(TILE, 0)],
  }
  const tiles = {} as GlassTiles
  for (const name of GLASS_SLICE_NAMES) {
    const url = drawTile(...specs[name])
    if (!url) return null
    tiles[name] = url
  }
  cached = tiles
  return cached
}
