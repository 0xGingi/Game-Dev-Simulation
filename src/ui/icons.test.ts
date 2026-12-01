import { expect, test } from 'bun:test'
import { ICON_SPRITES } from './iconSprites'
import { PAL } from './palette'

test('every pixel icon is a 12x12 grid on the shared palette', () => {
  for (const [name, rows] of Object.entries(ICON_SPRITES)) {
    expect({ name, h: rows.length }).toEqual({ name, h: 12 })
    for (const row of rows) {
      expect({ name, row, w: row.length }).toEqual({ name, row, w: 12 })
      for (const ch of row) if (ch !== '.') expect({ name, ch, known: ch in PAL }).toEqual({ name, ch, known: true })
    }
  }
})
