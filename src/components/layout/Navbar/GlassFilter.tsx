import { useLayoutEffect, useRef } from 'react'
import { GLASS_SLICE_NAMES, REFRACTION_SCALE, glassSliceLayout, type GlassTiles } from './liquidGlassMap'

interface GlassFilterProps {
  id: string
  tiles: GlassTiles
  radius: number
  /** Fixed element size. Leave out and pass `target` for an element that changes size. */
  size?: { width: number; height: number }
  target?: HTMLElement | null
}

const EMPTY_SIZE = { width: 0, height: 0 }

/**
 * SVG filter for `backdrop-filter: url(#id)`: eight rim tiles assembled over a neutral flood drive one
 * displacement, smoothed by a hairline blur so the shifted rim reads as a curve, not bands. Resizes are written straight to the tile attributes, so an animating element never re-renders React.
 */
export default function GlassFilter({ id, tiles, radius, size = EMPTY_SIZE, target }: GlassFilterProps) {
  const filterRef = useRef<SVGFilterElement>(null)
  const layout = glassSliceLayout(size.width, size.height, radius)

  useLayoutEffect(() => {
    if (!target) return
    const apply = () => {
      const next = glassSliceLayout(target.offsetWidth, target.offsetHeight, radius)
      for (const name of GLASS_SLICE_NAMES) {
        const image = filterRef.current?.querySelector(`feImage[result="${name}"]`)
        for (const [attribute, value] of Object.entries(next[name])) image?.setAttribute(attribute, String(value))
      }
    }
    apply()
    if (typeof ResizeObserver === 'undefined') return
    const observer = new ResizeObserver(apply)
    observer.observe(target)
    return () => observer.disconnect()
  }, [target, radius])

  return <svg aria-hidden="true" width="0" height="0" style={{ position: 'absolute' }}>
    <filter ref={filterRef} id={id} x="-50%" y="-50%" width="200%" height="200%" colorInterpolationFilters="sRGB">
      <feFlood floodColor="rgb(128,128,0)" result="neutral" />
      {GLASS_SLICE_NAMES.map(name => <feImage key={name} href={tiles[name]} {...layout[name]} preserveAspectRatio="none" result={name} />)}
      <feMerge result="map">
        <feMergeNode in="neutral" />
        {GLASS_SLICE_NAMES.map(name => <feMergeNode key={name} in={name} />)}
      </feMerge>
      <feDisplacementMap in="SourceGraphic" in2="map" scale={REFRACTION_SCALE} xChannelSelector="R" yChannelSelector="G" />
      <feGaussianBlur stdDeviation={0.7} />
    </filter>
  </svg>
}
