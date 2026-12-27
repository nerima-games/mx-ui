import { Schema } from 'effect'
import { describe, expect, it } from 'vitest'
import { createNotificationView } from '../src/application/notification-view'
import { UiQaMillisecondsSchema } from '../src/domain/ui-qa'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { ScreenIdentifierSchema } from '../src/screens/values'
import { DomainEventSchema } from '@nerima-games/mc-kernel'
import { fakeDocument, fakeElement } from './fake-dom'
import { achievementEvent } from './helpers/achievement-event'
import { PALETTE_VAR } from '../src/application/palette-css'

const millis = Schema.decodeUnknownSync(UiQaMillisecondsSchema)
const message = Schema.decodeUnknownSync(UiMessageTextSchema)
const identifier = Schema.decodeUnknownSync(ScreenIdentifierSchema)

describe('notification view', () => {
  it('waits for a free slot before showing a fourth advancement', () => {
    const factory = fakeDocument()
    let now = 0
    const view = createNotificationView(factory, factory.createElement('main'), { clock: () => millis(now), createHoverElement: () => fakeElement(factory.createElement('div')), language: 'en' })
    for (const text of ['one', 'two', 'three', 'four']) { view.push({ kind: 'advancement', text: message(text) }) }
    const slots = fakeElement(view.root).children
    expect(slots.map((slot) => slot.children[0]?.textContent)).toEqual(['one', 'two', 'three'])
    expect(view.pendingAchievements()).toEqual([])
    now = 5000
    view.update()
    expect(slots.filter((slot) => !slot.attributes.has('hidden')).map((slot) => slot.children[0]?.textContent)).toEqual(['four'])
    now = 9999
    view.update()
    expect(slots[0]?.attributes.has('hidden')).toBe(false)
    now = 10000
    view.update()
    expect(slots[0]?.attributes.has('hidden')).toBe(true)
  })

  it('returns displaced and never displayed achievement events in waiting order', () => {
    const factory = fakeDocument()
    let now = 0
    const view = createNotificationView(factory, factory.createElement('main'), { clock: () => millis(now), createHoverElement: () => fakeElement(factory.createElement('div')), language: 'en' })
    const first = achievementEvent('minecraft:story/mine_stone')
    const fourth = achievementEvent('minecraft:story/upgrade_tools')
    view.event(first)
    view.push({ kind: 'saved', text: message('two') })
    view.push({ kind: 'saved', text: message('three') })
    view.event(fourth)
    now = 1000
    view.push({ kind: 'saved', text: message('displaces first') })
    expect(view.pendingAchievements()).toEqual([fourth, first])
    now = 5000
    view.update()
    expect(view.pendingAchievements()).toEqual([])
    expect(fakeElement(view.root).children.filter((slot) => !slot.attributes.has('hidden')).map((slot) => slot.attributes.get('data-testid'))).toEqual(['toast-saved', 'toast-advancement', 'toast-advancement'])
    now = 9999
    view.update()
    expect(fakeElement(view.root).children[2]?.attributes.has('hidden')).toBe(false)
    now = 10000
    view.update()
    expect(fakeElement(view.root).children[2]?.attributes.has('hidden')).toBe(true)
  })

  it('keeps queued events through hover and can replay them in another language', () => {
    const factory = fakeDocument()
    let now = 0
    const create = (language: 'en' | 'ja') => createNotificationView(factory, factory.createElement('main'), { clock: () => millis(now), createHoverElement: () => fakeElement(factory.createElement('div')), language })
    const view = create('en')
    const events = (['minecraft:story/root', 'minecraft:story/mine_stone', 'minecraft:story/upgrade_tools', 'minecraft:story/smelt_iron'] as const).map(achievementEvent)
    events.forEach((event) => view.event(event))
    const slots = fakeElement(view.root).children
    slots.forEach((slot) => slot.dispatch('mouseenter'))
    now = 7000
    view.update()
    expect(view.pendingAchievements()).toEqual([events[3]])
    const waiting = view.pendingAchievements()
    view.dispose()
    expect(view.pendingAchievements()).toEqual([])
    const translated = create('ja')
    waiting.forEach((event) => translated.event(event))
    expect(fakeElement(translated.root).children[0]?.children[0]?.textContent).toContain('進捗を達成:')
  })

  it('pauses each notification on hover and expires it after five unhovered seconds', () => {
    const factory = fakeDocument()
    const parent = fakeElement(factory.createElement('main'))
    let now = 0
    const view = createNotificationView(factory, parent, { clock: () => millis(now), createHoverElement: () => fakeElement(factory.createElement('div')), language: 'en' })
    view.push({ kind: 'saved', text: message('Saved') })
    const [item] = fakeElement(view.root).children
    if (!item) { throw new Error('notification slot missing') }
    now = 2000
    item.dispatch('mouseenter')
    now = 9000
    view.update()
    expect(item.attributes.has('hidden')).toBe(false)
    item.dispatch('mouseleave')
    now = 11999
    view.update()
    expect(item.attributes.has('hidden')).toBe(false)
    now = 12000
    view.update()
    expect(item.attributes.has('hidden')).toBe(true)
    view.dispose()
    expect(item.listeners).toEqual([])
  })

  it('deduplicates the same inventory item for ten seconds', () => {
    const factory = fakeDocument()
    let now = 0
    const view = createNotificationView(factory, factory.createElement('main'), { clock: () => millis(now), createHoverElement: () => fakeElement(factory.createElement('div')), language: 'ja' })
    const push = (item: string) => view.push({ kind: 'inventoryFull', item: identifier(item), text: message(item) })
    push('stone')
    now = 9999
    push('stone')
    push('dirt')
    expect(fakeElement(view.root).children.filter((slot) => !slot.attributes.has('hidden'))).toHaveLength(1)
    now = 10000
    push('stone')
    expect(fakeElement(view.root).children.filter((slot) => !slot.attributes.has('hidden'))).toHaveLength(2)
  })
  it('converts only every fifth level event', () => {
    const factory = fakeDocument()
    const view = createNotificationView(factory, factory.createElement('main'), { clock: () => millis(0), createHoverElement: () => fakeElement(factory.createElement('div')), language: 'ja' })
    for (const level of [4, 5]) {
      view.event(Schema.decodeUnknownSync(DomainEventSchema)({ _tag: 'LevelUp', tick: 7, entity: 'player:one', position: { dimension: 'overworld', x: 0, y: 64, z: 0 }, level }))
    }
    const active = fakeElement(view.root).children.filter((slot) => !slot.attributes.has('hidden'))
    expect(active).toHaveLength(1)
    expect(active[0]?.children[0]?.textContent).toBe('レベル 5 になりました')
  })
  it('converts an achievement to its localized title', () => {
    const factory = fakeDocument()
    const view = createNotificationView(factory, factory.createElement('main'), { clock: () => millis(0), createHoverElement: () => fakeElement(factory.createElement('div')), language: 'ja' })
    view.event(achievementEvent('minecraft:story/mine_stone'))
    const active = fakeElement(view.root).children.filter((slot) => !slot.attributes.has('hidden'))
    expect(active).toHaveLength(1)
    expect(active[0]?.children[0]?.textContent).toContain('進捗を達成:')
  })
  it('keeps the newest three in arrival order even at the same time', () => {
    const factory = fakeDocument()
    const view = createNotificationView(factory, factory.createElement('main'), { clock: () => millis(0), createHoverElement: () => fakeElement(factory.createElement('div')), language: 'en' })
    for (const text of ['one', 'two', 'three', 'four']) { view.push({ kind: 'saved', text: message(text) }) }
    const slots = fakeElement(view.root).children
    expect(slots.filter((slot) => !slot.attributes.has('hidden')).map((slot) => slot.children[0]?.textContent)).toEqual(['four', 'two', 'three'])
    expect(slots.map((slot) => slot.style.properties.get('order'))).toEqual(['-4', '-2', '-3'])
    view.push({ kind: 'saved', text: message('five') })
    expect(slots.map((slot) => slot.children[0]?.textContent)).toEqual(['four', 'five', 'three'])
  })
  it('opens the screenshot when its button is activated', () => {
    const factory = fakeDocument()
    let opened = 0
    const view = createNotificationView(factory, factory.createElement('main'), { clock: () => millis(0), createHoverElement: () => fakeElement(factory.createElement('div')), language: 'en' })
    view.push({ kind: 'screenshot', text: message('Screenshot saved'), open: () => { opened += 1 } })
    const button = fakeElement(view.root).children[0]?.children[1]
    expect(button?.attributes.has('hidden')).toBe(false)
    expect(button?.style.properties.get('min-height')).toBe('var(--ui-hit-min, 44px)')
    expect(button?.style.properties.get('min-width')).toBe('var(--ui-hit-min, 44px)')
    button?.dispatch('click')
    expect(opened).toBe(1)
  })
  it('shows graphics notifications as information and opens settings', () => {
    const factory = fakeDocument()
    let opened = 0
    const view = createNotificationView(factory, factory.createElement('main'), { clock: () => millis(0), createHoverElement: () => fakeElement(factory.createElement('div')), language: 'ja' })
    const cases = [
      { kind: 'qualityDown', text: message('down') },
      { kind: 'qualityUp', text: message('up') },
      { kind: 'softwareRenderer', text: message('software') },
      { kind: 'lowerDistance', text: message('distance'), open: () => { opened += 1 } },
    ] as const
    for (const notification of cases) {
      view.push(notification)
      const slot = fakeElement(view.root).children.find((item) => item.attributes.get('aria-label') === notification.text)
      expect(slot?.attributes.get('role')).toBe('status')
      expect(slot?.style.properties.get('box-shadow')).toBe(`inset 0 0 0 2px ${PALETTE_VAR.statusInfo}`)
      const button = slot?.children[1]
      expect(button?.attributes.has('hidden')).toBe(notification.kind !== 'lowerDistance')
      if (notification.kind === 'lowerDistance') {
        expect(button?.textContent).toBe('設定を開く')
        button?.dispatch('click')
        expect(opened).toBe(1)
      }
    }
  })
  it('restores the screenshot label when a settings slot is reused', () => {
    const factory = fakeDocument()
    const view = createNotificationView(factory, factory.createElement('main'), { clock: () => millis(0), createHoverElement: () => fakeElement(factory.createElement('div')), language: 'ja' })
    view.push({ kind: 'lowerDistance', text: message('distance'), open: () => undefined })
    view.push({ kind: 'saved', text: message('saved') })
    view.push({ kind: 'saved', text: message('saved again') })
    view.push({ kind: 'screenshot', text: message('screenshot'), open: () => undefined })
    const screenshot = fakeElement(view.root).children.find((item) => item.attributes.get('aria-label') === 'screenshot')
    expect(screenshot?.children[1]?.textContent).toBe('開く')
  })
  it('announces a failed travel as an alert and restores the status role when the slot is reused', () => {
    const factory = fakeDocument()
    const view = createNotificationView(factory, factory.createElement('main'), { clock: () => millis(0), createHoverElement: () => fakeElement(factory.createElement('div')), language: 'en' })
    view.push({ kind: 'travelFailed', text: message("Couldn't travel") })
    const [first] = fakeElement(view.root).children
    expect(first?.attributes.get('role')).toBe('alert')
    expect(first?.attributes.get('data-testid')).toBe('toast-travelFailed')
    view.push({ kind: 'spawnSet', text: message('Respawn point set') })
    view.push({ kind: 'reconnected', text: message('Reconnected') })
    view.push({ kind: 'saved', text: message('Saved') })
    expect(first?.attributes.get('data-testid')).toBe('toast-saved')
    expect(first?.attributes.get('role')).toBe('status')
  })
  it('draws a border for every notification kind', () => {
    const factory = fakeDocument()
    const view = createNotificationView(factory, factory.createElement('main'), { clock: () => millis(0), createHoverElement: () => fakeElement(factory.createElement('div')), language: 'en' })
    const cases = [
      [{ kind: 'advancement', text: message('a') }, PALETTE_VAR.statusAlert],
      [{ kind: 'screenshot', text: message('s'), open: () => undefined }, PALETTE_VAR.statusInfo],
      [{ kind: 'levelUp', text: message('l') }, PALETTE_VAR.statusOk],
      [{ kind: 'saved', text: message('s') }, PALETTE_VAR.statusOk],
      [{ kind: 'inventoryFull', text: message('i'), item: identifier('stone') }, PALETTE_VAR.statusAlert],
      [{ kind: 'bedMissing', text: message('b') }, PALETTE_VAR.statusAlert],
      [{ kind: 'spawnSet', text: message('p') }, PALETTE_VAR.statusOk],
      [{ kind: 'reconnected', text: message('r') }, PALETTE_VAR.statusOk],
      [{ kind: 'travelFailed', text: message('t') }, PALETTE_VAR.statusAlert],
    ] as const
    for (const [notification, color] of cases) {
      view.push(notification)
      const slot = fakeElement(view.root).children.find((item) => item.attributes.get('aria-label') === notification.text)
      expect(slot?.style.properties.get('box-shadow')).toBe(`inset 0 0 0 2px ${color}`)
    }
  })
})
