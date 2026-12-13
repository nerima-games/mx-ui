import { describe, expect, it } from 'vitest'
import { PALETTE_SOURCE, PALETTE_VALUE } from '../src/application/palette-css'
import { TEXT_CONTRAST_MIN, UI_CONTRAST_MIN, contrastRatio, cssColor } from '../src/domain/palette'

describe('lane A screen palette', () => {
  it('keeps screen text above the existing contrast floors on every solid screen background', () => {
    const backgrounds = [
      'loadingBackground', 'startupBackground', 'quitBackground', 'travelEnd', 'travelNether',
      'travelOverworld', 'travelPortal', 'travelPortalLow', 'travelPortalHigh', 'travelPortalReduced',
    ] as const
    expect(PALETTE_VALUE.screenText).toBe(cssColor(PALETTE_SOURCE.screenText))
    for (const name of backgrounds) {
      expect(PALETTE_VALUE[name]).toBe(cssColor(PALETTE_SOURCE[name]))
      const ratio = contrastRatio(PALETTE_SOURCE.screenText, PALETTE_SOURCE[name])
      expect(ratio, name).toBeGreaterThanOrEqual(TEXT_CONTRAST_MIN)
      expect(ratio, name).toBeGreaterThanOrEqual(UI_CONTRAST_MIN)
    }
  })
})
