import { FixedDurationSecs, MonotonicTimeSecs } from '@nerima-games/mc-kernel'
import { Schema } from 'effect'
import { JSDOM } from 'jsdom'
import { describe, expect, it } from 'vitest'
import { createCrosshairFeedbackView } from '../src/application/crosshair-feedback-view.js'
import { UiMessageTextSchema } from '../src/domain/ui-language.js'
import { ScreenIndexSchema, ScreenNumberSchema } from '../src/screens/values.js'
import { advanceTimedCrosshair, initialTimedCrosshairState, type CrosshairFeedback } from '../src/domain/crosshair-feedback.js'

const text = Schema.decodeUnknownSync(UiMessageTextSchema)
const numberValue = Schema.decodeUnknownSync(ScreenNumberSchema)
const index = Schema.decodeUnknownSync(ScreenIndexSchema)
const mining = { canHarvest: false, remainingSecs: FixedDurationSecs(5), requirement: { category: 'pickaxe', minTier: 'stone' } } as const

describe('crosshair feedback', () => {
  it('rejects malformed input, retains unchanged live nodes, and clears markers', () => {
    const { document, MutationObserver } = new JSDOM('<!doctype html><body></body>').window
    const view = createCrosshairFeedbackView(document, document.body)
    const root = document.querySelector('[data-mx-ui="crosshair-feedback"]')
    if (root === null) { throw new Error('missing feedback root') }
    const broken = new Proxy({}, { get: () => { throw new Error('invalid input') } })
    for (const input of [null, 'x', broken, { kind: 'wrongTool' }, { kind: 'longMining' }, { kind: 'unknown' }]) {
      Reflect.apply(view.render, view, [input, 'en'])
      expect(root.hasAttribute('hidden')).toBe(true)
    }
    const state = initialTimedCrosshairState()
    expect(Reflect.apply(advanceTimedCrosshair, undefined, [null, MonotonicTimeSecs(1)]).lastWrongToolByBlock.size).toBe(0)
    expect(Reflect.apply(advanceTimedCrosshair, undefined, [state, Number.NaN])).toBe(state)
    expect(Reflect.apply(advanceTimedCrosshair, undefined, [state, -1])).toBe(state)
    for (const input of [{ feedback: null }, { feedback: { kind: 'wrongTool' }, blockType: 'stone' }, { feedback: { kind: 'unknown' } }]) {
      const next = Reflect.apply(advanceTimedCrosshair, undefined, [state, MonotonicTimeSecs(1), input])
      expect(next.active).toBeUndefined()
    }
    view.render({ kind: 'fishing' }, 'en')
    const child = root.firstChild
    const observer = new MutationObserver(() => undefined)
    observer.observe(root, { attributes: true, childList: true, subtree: true, characterData: true })
    view.render({ kind: 'fishing' }, 'en')
    expect(observer.takeRecords()).toHaveLength(0)
    expect(root.firstChild).toBe(child)
    view.render({ kind: 'lure', animal: text('Cow') }, 'en')
    expect(root.textContent).toContain('Cow')
    view.render({ kind: 'lure', animal: text('Sheep') }, 'en')
    expect(root.textContent).toContain('Sheep')
    view.render(undefined, 'en')
    for (const name of ['data-screen', 'data-screen-state', 'aria-live']) { expect(root.hasAttribute(name)).toBe(false) }
  })

  it('shows fall damage as a caption and preserves literal riding keys', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const view = createCrosshairFeedbackView(document, document.body)
    view.render({ kind: 'damageDirection', direction: 'front', fallDamage: numberValue(4) }, 'en')
    expect(document.body.textContent).toContain('Fall damage 4')
    expect(document.querySelector('[data-mx-ui="crosshair-feedback"]')?.getAttribute('aria-live')).toBe('polite')
    expect(document.querySelector('[data-mx-ui="damage-direction"]')).toBeNull()
    view.render({ kind: 'riding', key: text('$&') }, 'en')
    expect(document.body.textContent).toContain('Press $&')
    view.render({ kind: 'damageDirection', direction: 'left' }, 'en')
    expect(document.querySelector('[data-mx-ui="crosshair-feedback"]')?.firstElementChild?.getAttribute('style')).toContain('left: calc(50% - 36px)')
    view.render({ kind: 'damageDirection', direction: 'right' }, 'en')
    expect(document.querySelector('[data-mx-ui="crosshair-feedback"]')?.firstElementChild?.getAttribute('style')).toContain('left: calc(50% + 36px)')
  })
  it('expires transient events and throttles wrong tools per block type', () => {
    const wrongTool = { feedback: { kind: 'wrongTool', mining, toolName: text('stone') }, blockType: 'iron_ore' } as const
    const start = initialTimedCrosshairState()
    const first = advanceTimedCrosshair(start, MonotonicTimeSecs(10), wrongTool)
    expect(advanceTimedCrosshair(start, MonotonicTimeSecs(10), { ...wrongTool, blockType: '' }).active).toBeUndefined()
    expect(start.lastWrongToolByBlock.size).toBe(0)
    expect(first.active?.feedback.kind).toBe('wrongTool')
    expect(advanceTimedCrosshair(first, MonotonicTimeSecs(12.999)).active).toBeDefined()
    const expired = advanceTimedCrosshair(first, MonotonicTimeSecs(13))
    expect(expired.active).toBeUndefined()
    expect(advanceTimedCrosshair(expired, MonotonicTimeSecs(39.999), wrongTool).active).toBeUndefined()
    expect(advanceTimedCrosshair(expired, MonotonicTimeSecs(40), wrongTool).active?.feedback.kind).toBe('wrongTool')
    expect(advanceTimedCrosshair(expired, MonotonicTimeSecs(14), { ...wrongTool, blockType: 'gold_ore' }).active).toBeDefined()
    expect(advanceTimedCrosshair(first, MonotonicTimeSecs(9), wrongTool)).toBe(first)
    const riding = advanceTimedCrosshair(first, MonotonicTimeSecs(11), { feedback: { kind: 'riding', key: text('Shift') } })
    expect(advanceTimedCrosshair(riding, MonotonicTimeSecs(15.999)).active?.feedback.kind).toBe('riding')
    expect(advanceTimedCrosshair(riding, MonotonicTimeSecs(16)).active).toBeUndefined()
    const hungry = advanceTimedCrosshair(riding, MonotonicTimeSecs(12), { feedback: { kind: 'hungerNoSprint' } })
    expect(advanceTimedCrosshair(hungry, MonotonicTimeSecs(15)).active).toBeUndefined()
    expect(advanceTimedCrosshair(first, MonotonicTimeSecs(11), { ...wrongTool, feedback: { ...wrongTool.feedback, mining: { ...mining, canHarvest: true } } }).active).toEqual(first.active)
  })

  it('projects mining, bow, and animal feedback from supplied observations', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const view = createCrosshairFeedbackView(document, document.body)
    view.render({ kind: 'wrongTool', mining, toolName: text('石のツルハシ') }, 'ja')
    expect(document.body.textContent).toContain('石のツルハシ以上が必要')
    view.render({ kind: 'wrongTool', mining: { ...mining, canHarvest: true }, toolName: text('stone') }, 'en')
    expect(document.querySelector('[data-mx-ui="crosshair-feedback"]')?.hasAttribute('hidden')).toBe(true)
    view.render({ kind: 'longMining', mining, blockName: text('Obsidian'), progress: numberValue(0.4) }, 'en')
    expect(document.body.textContent).toContain('Obsidian · 5 s left')
    expect(document.querySelector('[role="progressbar"]')?.getAttribute('aria-valuenow')).toBe('40')
    view.render({ kind: 'bow', drawSecs: numberValue(0.5), arrows: index(0) }, 'en')
    expect(document.body.textContent).toContain('No arrows')
    expect(document.querySelector('[role="progressbar"]')).toBeNull()
    view.render({ kind: 'cooldown', remainingSecs: numberValue(59.5) }, 'ja')
    expect(document.body.textContent).toContain('1:00')
    expect(document.querySelector('[data-screen="S34"]')?.getAttribute('data-screen-state')).toBe('cooldown')
    view.render(undefined, 'en')
    expect(document.body.textContent).toBe('')
  })

  it('renders each remaining feedback state from its supplied values', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const view = createCrosshairFeedbackView(document, document.body)
    const cases: ReadonlyArray<readonly [CrosshairFeedback, string]> = [
      [{ kind: 'bow', drawSecs: numberValue(0.5), arrows: index(2) }, 'Draw 0.5'],
      [{ kind: 'shield' }, 'Blocking'],
      [{ kind: 'shieldDisabled', remainingSecs: numberValue(4) }, '4 s'],
      [{ kind: 'riding', key: text('C') }, 'Press C'],
      [{ kind: 'hungerNoSprint' }, '6 or lower'],
      [{ kind: 'absorption', points: index(4) }, 'Absorption 4'],
      [{ kind: 'damageDirection', direction: 'left' }, '◀'],
      [{ kind: 'damageDirection', direction: 'right' }, '▶'],
      [{ kind: 'damageDirection', direction: 'front' }, '▲'],
      [{ kind: 'damageDirection', direction: 'back' }, '▼'],
      [{ kind: 'fishing' }, 'Bobber dipped'],
      [{ kind: 'lure', animal: text('Cow') }, 'Cow is following'],
      [{ kind: 'love', animal: text('Cow') }, 'Cow is in love'],
      [{ kind: 'baby' }, 'A baby was born'],
      [{ kind: 'shear', item: text('Wool'), count: index(2) }, 'Wool ×2'],
    ]
    for (const [feedback, expected] of cases) {
      view.render(feedback, 'en')
      expect(document.body.textContent).toContain(expected)
      if (feedback.kind === 'damageDirection') {
        expect(document.querySelector('[data-mx-ui="damage-direction"]')?.getAttribute('data-direction')).toBe(feedback.direction)
      }
    }
    view.destroy()
    expect(document.querySelector('[data-mx-ui="crosshair-feedback"]')?.hasAttribute('hidden')).toBe(true)
  })

  it('places action feedback below the crosshair and captions in a live region', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const view = createCrosshairFeedbackView(document, document.body)
    view.render({ kind: 'wrongTool', mining, toolName: text('stone') }, 'en')
    const root = document.querySelector<HTMLElement>('[data-mx-ui="crosshair-feedback"]')
    expect(root?.firstElementChild?.getAttribute('style')).toContain('top: calc(50% + 24px)')
    expect(root?.getAttribute('aria-live')).toBe('off')
    view.render({ kind: 'longMining', mining, blockName: text('Obsidian'), progress: numberValue(0.4) }, 'en')
    expect(root?.firstElementChild?.getAttribute('style')).toContain('translate(-50%, -28px)')
    view.render({ kind: 'fishing' }, 'en')
    expect(root?.getAttribute('aria-live')).toBe('polite')
    expect(root?.firstElementChild?.getAttribute('style')).toContain('right: 24px')
  })

  it('does not invent feedback for unavailable or out-of-range observations', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const view = createCrosshairFeedbackView(document, document.body)
    const cases: ReadonlyArray<CrosshairFeedback> = [
      { kind: 'longMining', mining: { ...mining, remainingSecs: null }, blockName: text('Stone'), progress: numberValue(0.5) },
      { kind: 'longMining', mining: { ...mining, remainingSecs: FixedDurationSecs(0) }, blockName: text('Stone'), progress: numberValue(0.5) },
      { kind: 'longMining', mining, blockName: text('Stone'), progress: numberValue(2) },
      { kind: 'bow', drawSecs: numberValue(-1), arrows: index(1) },
      { kind: 'shieldDisabled', remainingSecs: numberValue(-1) },
      { kind: 'damageDirection', direction: 'front', fallDamage: numberValue(-1) },
      { kind: 'cooldown', remainingSecs: numberValue(-1) },
      { kind: 'absorption', points: index(0) },
      { kind: 'shear', item: text('Wool'), count: index(0) },
    ]
    for (const feedback of cases) {
      view.render(feedback, 'en')
      expect(document.querySelector('[data-mx-ui="crosshair-feedback"]')?.hasAttribute('hidden')).toBe(true)
    }
  })
})
