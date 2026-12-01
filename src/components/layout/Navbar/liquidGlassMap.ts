/** Chromium-only gate: SVG filters inside backdrop-filter are only honoured there. */
export function supportsLiquidRefraction(): boolean {
  if (typeof navigator === 'undefined' || typeof CSS === 'undefined') return false
  // navigator.userAgentData only exists in secure contexts (not on http://<LAN-ip>),
  // so fall back to the user agent: Chrome / Chromium / Edge / Brave, never iOS browsers.
  const ua = navigator.userAgent
  const chromium = 'userAgentData' in navigator || (/\b(?:Chrome|Chromium|Edg)\//.test(ua) && !/\b(?:CriOS|EdgiOS|FxiOS|OPiOS)\b/.test(ua) && !/iPhone|iPad|iPod/.test(ua))
  return chromium && !!CSS.supports?.('backdrop-filter', 'url(#x)')
}

const MAP_WIDTH = 256
const MAP_HEIGHT = 80
// How far the bend reaches in from each edge, as a fraction of that axis (0.5 would meet in the middle).
const REACH = 0.45
// Peak channel offset from neutral (128) at the very edge.
const PEAK = 90

/** Signed channel offset along one axis: negative on the near edge, positive on the far edge, 0 in the middle. */
function bend(index: number, size: number): number {
  const position = index / (size - 1)
  const edge = Math.min(position, 1 - position)
  const strength = Math.max(0, 1 - edge / REACH) ** 2
  return (position < 0.5 ? -1 : 1) * PEAK * strength
}

let cached: string | null = null

/**
 * Displacement map for the glass rim: each edge samples slightly outward, easing (quadratically) to
 * neutral near the middle. R only varies across and G only down, and feImage stretches the map to the
 * element box, so a single map fits every size.
 */
export function createGlassMap(): string | null {
  if (cached) return cached
  if (typeof document === 'undefined') return null
  const canvas = document.createElement('canvas')
  canvas.width = MAP_WIDTH
  canvas.height = MAP_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) return null
  const img = ctx.createImageData(MAP_WIDTH, MAP_HEIGHT)
  for (let y = 0; y < MAP_HEIGHT; y++) {
    for (let x = 0; x < MAP_WIDTH; x++) {
      const i = (y * MAP_WIDTH + x) * 4
      img.data[i] = Math.round(128 + bend(x, MAP_WIDTH))
      img.data[i + 1] = Math.round(128 + bend(y, MAP_HEIGHT))
      img.data[i + 2] = 128
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  cached = canvas.toDataURL()
  return cached
}
