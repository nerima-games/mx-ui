import { describe, expect, it } from 'vitest'
import { Result, Schema } from 'effect'
import { HeldToolScreenInputSchema, heldToolHidesHud } from '../src/domain/held-tool-screen'
import { createHeldToolScreenView } from '../src/application/held-tool-screen-view'
import { fakeDocument, fakeElement, writeNames } from './fake-dom'

const mount = () => {
  const factory = fakeDocument()
  const view = createHeldToolScreenView(factory, factory.createElement('div'))
  return { factory, view, root: fakeElement(view.root) }
}

describe('held tool screen', () => {
  it('decodes valid inputs and rejects malformed values', () => {
    const decode = Schema.decodeUnknownResult(HeldToolScreenInputSchema, { onExcessProperty: 'error' })
    for (const input of [{ kind: 'none' }, { kind: 'map' }, { kind: 'mapUnavailable' }, { kind: 'compass', compass: { kind: 'spinning' } }, { kind: 'clock', clock: { kind: 'spinning' } }, { kind: 'spyglass', active: true }]) {
      expect(Result.isSuccess(decode(input))).toBe(true)
    }
    for (const input of [null, {}, { kind: 'map', extra: true }, { kind: 'clock', clock: { kind: 'time', dayFraction: 1 } }, { kind: 'compass', compass: { kind: 'target', bearingRadians: NaN } }]) {
      expect(Result.isFailure(decode(input))).toBe(true)
      expect(heldToolHidesHud(input)).toBe(false)
    }
    expect(heldToolHidesHud({ kind: 'spyglass', active: true })).toBe(true)
    expect(heldToolHidesHud({ kind: 'spyglass', active: false })).toBe(false)
    expect(heldToolHidesHud({ kind: 'map' })).toBe(false)
  })

  it('renders and clears states without redundant writes', () => {
    const { factory, view, root } = mount()
    view.render({ kind: 'map' }, 'ja')
    expect(root.attributes.get('data-screen')).toBe('S32')
    expect(root.attributes.get('data-screen-state')).toBe('map')
    expect(factory.created.at(-1)?.attributes.get('aria-label')).toBe('地図: 中央が現在地。北が上')
    const mark = factory.mark()
    view.render({ kind: 'map' }, 'ja')
    expect(writeNames(factory.since(mark))).toEqual([])
    expect(view.render({ kind: 'bad' }, 'ja')).toEqual(Result.fail({ _tag: 'InvalidHeldToolScreenInput' }))
    expect(root.attributes.has('data-screen')).toBe(false)
    view.render({ kind: 'mapUnavailable' }, 'ja')
    expect(root.attributes.get('data-held-tool-status')).toBe('unavailable')
    view.render({ kind: 'none' }, 'ja')
    expect(root.attributes.has('data-held-tool-status')).toBe(false)
    view.render({ kind: 'spyglass', active: false }, 'ja')
    expect(root.attributes.has('data-screen')).toBe(false)
    view.render({ kind: 'spyglass', active: true }, 'ja')
    expect(root.attributes.get('data-screen-state')).toBe('spyglass')
    view.render({ kind: 'compass', compass: { kind: 'spinning' } }, 'en')
    expect(factory.created.at(-1)?.attributes.get('aria-label')).toBe('The compass is spinning')
    view.render({ kind: 'clock', clock: { kind: 'spinning' } }, 'ja')
    expect(root.attributes.get('data-screen-state')).toBe('clock')
    expect(factory.created.at(-1)?.attributes.get('aria-label')).toBe('時計が回り続けています')
    view.destroy()
    view.destroy()
    expect(root.attributes.has('data-screen')).toBe(false)
  })

  it('classifies compass boundaries', () => {
    const { factory, view } = mount()
    for (const [angle, direction] of [[-Math.PI, '後ろ'], [-3 * Math.PI / 4, '後ろ'], [-Math.PI / 2, '右'], [-Math.PI / 4, '前'], [Math.PI / 4, '前'], [Math.PI / 2, '左'], [3 * Math.PI / 4, '後ろ']] as const) {
      view.render({ kind: 'compass', compass: { kind: 'target', bearingRadians: angle } }, 'ja')
      expect(factory.created.at(-1)?.attributes.get('aria-label')).toBe(`初期地点は${direction}`)
    }
  })

  it('classifies clock boundaries', () => {
    const { factory, view } = mount()
    for (const [fraction, phase] of [[0, '夜'], [0.25, '明け方'], [0.30, '昼'], [0.70, '夕方'], [0.75, '夜']] as const) {
      view.render({ kind: 'clock', clock: { kind: 'time', dayFraction: fraction } }, 'ja')
      expect(factory.created.at(-1)?.attributes.get('aria-label')).toBe(`時計: ${phase}`)
    }
  })
})
