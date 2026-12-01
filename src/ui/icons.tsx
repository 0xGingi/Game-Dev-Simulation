// Game Dev Simulation pixel icons: 12x12 sprites on the shared palette (see pixel.tsx).
// Glyph icons use 'x' (currentColor) so they follow button text color.
import { ICON_SPRITES, type IconName } from './iconSprites'
import { PAL } from './palette'
import { Sprite } from './pixel'

export type { IconName }

/**
 * Pixel icon. In HTML it sits on the text baseline; inside another <svg> pass x/y to place it
 * (size 12 = one sprite pixel per scene pixel). Decorative unless `label` is given.
 */
export function Icon({ name, size = 18, label, x, y, className }: { name: IconName; size?: number; label?: string; x?: number; y?: number; className?: string }) {
  return (
    <svg className={`icon ${className ?? ''}`} viewBox="0 0 12 12" width={size} height={size} x={x} y={y} shapeRendering="crispEdges"
      role={label ? 'img' : undefined} aria-label={label} aria-hidden={label ? undefined : true} focusable="false">
      {label && <title>{label}</title>}
      <Sprite rows={ICON_SPRITES[name]} pal={PAL} />
    </svg>
  )
}
