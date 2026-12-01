// Shared pixel palette and color helpers.
/** Shared 16-bit palette. Characters map to colors; 'x' means currentColor. */
export const PAL: Record<string, string> = {
  k: '#24203a', // ink / outline
  w: '#f6f2ea', g: '#c7c3d6', G: '#8a86a0', d: '#55506d',
  r: '#e0484f', R: '#9c2a3a', o: '#f08a3c', y: '#f2c94c', Y: '#c98a1e',
  l: '#5fc46a', L: '#2f7d4a', c: '#57d6e8', b: '#4d6fd8', B: '#2c3f8f',
  p: '#8a5bd6', P: '#563a99', n: '#a5683c', N: '#6b3f24', t: '#e3b17a', m: '#ec7fb0',
  x: 'currentColor',
}

/** Darken a #rrggbb color by a factor (0..1) — for sprite shading. */
export function shade(hex: string, f = 0.75) {
  const n = parseInt(hex.slice(1), 16)
  const c = (v: number) => Math.round(v * f).toString(16).padStart(2, '0')
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`
}
