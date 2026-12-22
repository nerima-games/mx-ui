import { describe, expect, expectTypeOf, it } from 'vitest'
import { COLOR_VISION_MODES } from '../src/domain/accessibility'
import { COLLAPSE_SEPARATION, CRITICAL_PAIRS, STATUS_ALERT, STATUS_BUSY, STATUS_INFO, STATUS_OK, relativeLuminance, separation, simulateColorVision, surveyPalette, type Rgb } from '../src/domain/palette'
import { IDLE_SAVE_STATUS, saveStatus, saveStatusMessage, type SaveNotice, type SaveStatusInput } from '../src/domain/save-status'
import type { UiMessageText } from '../src/domain/ui-language'
import { createSaveIndicator } from '../src/application/save-indicator'
import { PALETTE_PROPERTY, PALETTE_VAR } from '../src/application/palette-css'
import { fakeDocument, fakeElement } from './fake-dom'
import { saveActions, saveFixture, saveTime } from '../apps/browser-harness/scenarios/save-status-fixture'

describe('save indicator', () => {
  it('requires failure history to be supplied as a pair', () => {
    type Base = { state: 'failed'; reason: 'quota'; retryIn: UiMessageText }
    type RelativeOnly = Base & { relative: UiMessageText }
    type TimeOnly = Base & { time: UiMessageText }
    expectTypeOf<Base extends SaveNotice ? true : false>().toEqualTypeOf<true>()
    expectTypeOf<(Base & { relative: UiMessageText; time: UiMessageText }) extends SaveStatusInput ? true : false>().toEqualTypeOf<true>()
    expectTypeOf<RelativeOnly extends SaveNotice ? true : false>().toEqualTypeOf<false>()
    expectTypeOf<TimeOnly extends SaveStatusInput ? true : false>().toEqualTypeOf<false>()
  })
  it('preserves failure and retry details when constructing a save status', () => {
    for (const state of ['failed', 'retrying'] as const) {
      const input = saveFixture(state, 0)
      if (input.state !== state) { throw new Error('unexpected fixture state') }
      expect(saveStatus(input, saveTime(100))).toEqual(input)
    }
  })
  it('keeps failure and retry visible and expires recovery at five seconds', () => {
    expect(saveStatusMessage(IDLE_SAVE_STATUS, saveTime(100))).toBeUndefined()
    for (const state of ['failed', 'retrying'] as const) {
      const status = saveFixture(state, 0)
      expect(saveStatusMessage(status, saveTime(86400))).toEqual(status)
    }
    const recovered = saveFixture('recovered', 100)
    expect(saveStatusMessage(recovered, saveTime(104.999))).toEqual(recovered)
    expect(saveStatusMessage(recovered, saveTime(105))).toBeUndefined()
    expect(saveStatusMessage(recovered, saveTime(99))).toEqual(recovered)
  })
  it('keeps palette tokens and distinct visible glyphs on its own root', () => {
    const factory = fakeDocument()
    const parent = fakeElement(factory.createElement('div'))
    const view = createSaveIndicator(factory, parent, saveActions)
    const root = fakeElement(view.root)
    expect(root.style.properties.has(PALETTE_PROPERTY.statusOk)).toBe(true)
    const states = ['failed', 'retrying', 'recovered'] as const
    const glyphs = states.map((state) => root.find('data-save-glyph', state))
    expect(glyphs.map((glyph) => glyph?.textContent)).toEqual(['✖', '⟳', '✔'])
    expect(glyphs.map((glyph) => glyph?.style.properties.get('color'))).toEqual([PALETTE_VAR.statusAlert, PALETTE_VAR.statusBusy, PALETTE_VAR.statusOk])
    expect(glyphs.every((glyph) => glyph?.attributes.get('aria-hidden') === 'true')).toBe(true)
    expect([...parent.style.properties.keys()].filter((name) => name.startsWith('--mx-ui-'))).toEqual([])
    for (const state of states) {
      view.render(saveFixture(state, 0), 'en', saveTime(0))
      expect(glyphs.filter((glyph) => !glyph?.attributes.has('hidden')).map((glyph) => glyph?.attributes.get('data-save-glyph'))).toEqual([state])
    }
  })
  it('does not mutate a repeated rendering', () => {
    const factory = fakeDocument()
    const view = createSaveIndicator(factory, factory.createElement('main'), saveActions)
    const state = saveFixture('failed', 0)
    view.render(state, 'en', saveTime(0))
    const before = factory.mark()
    view.render(state, 'en', saveTime(1))
    expect(factory.since(before)).toEqual([])
    view.render(IDLE_SAVE_STATUS, 'en', saveTime(1))
    const hidden = factory.mark()
    view.render(IDLE_SAVE_STATUS, 'en', saveTime(2))
    expect(factory.since(hidden)).toEqual([])
  })
  it('preserves the colour-vision distinction and the shape requirement', () => {
    const referenceSaved: Rgb = [215, 247, 194]
    const referenceFailed: Rgb = [255, 214, 210]
    const worst = (a: Rgb, b: Rgb) => Math.min(...COLOR_VISION_MODES.map((mode) => separation(simulateColorVision(a, mode), simulateColorVision(b, mode))))
    expect(worst(referenceSaved, referenceFailed)).toBeLessThan(COLLAPSE_SEPARATION)
    expect(worst(STATUS_OK, STATUS_ALERT)).toBeGreaterThanOrEqual(COLLAPSE_SEPARATION)
    const pair = surveyPalette().pairs.find((reading) => reading.pair.left.name === 'status ok' && reading.pair.right.name === 'status busy')
    expect(pair?.pair.alsoDistinguishedBy).toContain('shape')
    expect(pair?.collapsed).toBe(false)
    expect(pair?.hueOnly).toBe(true)
    expect(relativeLuminance(STATUS_OK)).toBeGreaterThan(relativeLuminance(STATUS_BUSY))
    expect(relativeLuminance(STATUS_BUSY)).toBeGreaterThan(relativeLuminance(STATUS_INFO))
    expect(relativeLuminance(STATUS_INFO)).toBeGreaterThan(relativeLuminance(STATUS_ALERT))
    for (const color of [STATUS_OK, STATUS_BUSY, STATUS_ALERT]) {
      expect(worst(STATUS_INFO, color)).toBeGreaterThanOrEqual(COLLAPSE_SEPARATION)
    }
    expect(CRITICAL_PAIRS.every((critical) => critical.alsoDistinguishedBy.length > 0)).toBe(true)
  })
})
