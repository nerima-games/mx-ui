// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createKeyCap, createScreenButton, createScreenDialog, createScreenItemIcon, createScreenPanel, createScreenProgress, createScreenReason, createScreenSlider, createScreenSlot, createScreenToast, createScreenToastQueue, createScreenToggle, focusScreenDialog, pushScreenToast, updateScreenProgress, updateScreenSlider, updateScreenToggle } from '../src/screens/components'
import { createScreenSegmented, createScreenTooltip, updateScreenSegmented } from '../src/screens/interactions'
import { setScreenIdentity } from '../src/screens/screen-root'
import { Schema } from 'effect'
import { UiMessageTextSchema } from '../src/domain/ui-language'
import { ScreenAssetSourceSchema, ScreenIdentifierSchema, ScreenIndexSchema, ScreenNumberSchema } from '../src/screens/values'
import { setSlotButtonView, updateSlotElement } from '../src/application/slot-element'
import { slotView } from '../src/domain/hud-view-model'
import { fakeDocument, fakeElement } from './fake-dom'

const identifier = Schema.decodeUnknownSync(ScreenIdentifierSchema)
const message = Schema.decodeUnknownSync(UiMessageTextSchema)
const asset = Schema.decodeUnknownSync(ScreenAssetSourceSchema)
const indexValue = Schema.decodeUnknownSync(ScreenIndexSchema)
const numberValue = Schema.decodeUnknownSync(ScreenNumberSchema)

afterEach(() => { document.body.replaceChildren(); vi.useRealTimers() })

const element = (value: unknown): HTMLElement => {
  if (!(value instanceof HTMLElement)) { throw new Error('Expected an HTMLElement') }
  return value
}

const buttonElement = (value: unknown): HTMLButtonElement => {
  if (!(value instanceof HTMLButtonElement)) { throw new Error('Expected a button') }
  return value
}

describe('screen components', () => {
  it('uses the shared slot projection and button attributes', () => {
    const slot = createScreenSlot(document, { region: identifier('inventory'), index: indexValue(2), hud: false })
    const root = buttonElement(slot.root)
    expect(root.getAttribute('aria-label')).toBe('空きスロット')
    expect(root.getAttribute('data-slot-index')).toBe('2')
    const view = { ...slotView({ itemId: 'stone', count: 3 }, 2, 0), durabilityPercent: 60 }
    updateSlotElement(slot, view)
    setSlotButtonView(slot, { disabled: true, focused: false, label: 'Stone, 3', tabStop: false })
    expect(root.disabled).toBe(true)
    expect(root.querySelector('[data-mx-ui="slot-item"]')?.textContent).toBe('Stone')
    expect(root.querySelector('[data-mx-ui="slot-count"]')?.textContent).toBe(view.countLabel)
    expect(root.querySelector<HTMLElement>('[data-mx-ui="slot-durability-fill"]')?.style.width).toBe('60%')
  })

  it('retains both descriptions when a tooltip is disposed', () => {
    const target = document.createElement('button')
    target.setAttribute('aria-describedby', 'existing')
    createScreenReason(document, target, { id: identifier('reason'), text: message('Unavailable') })
    const tip = createScreenTooltip(document, target, { id: identifier('tip'), text: message('Details') })
    expect(target.getAttribute('aria-describedby')).toBe('existing reason tip')
    tip.dispose()
    expect(target.getAttribute('aria-describedby')).toBe('existing reason')
  })

  it('adds a reason through the minimal DOM surface', () => {
    const factory = fakeDocument()
    const target = factory.createElement('button')
    createScreenReason(factory, target, { id: identifier('reason'), text: message('Unavailable') })
    expect(fakeElement(target).attributes.get('aria-describedby')).toBe('reason')
  })

  it('clamps out-of-range selections and progress', () => {
    const group = createScreenSegmented(document, { key: identifier('mode'), label: message('Mode'), choices: ['One', 'Two', 'Three'].map((choice) => message(choice)), selected: indexValue(9) })
    expect(element(group.options[2]).getAttribute('tabindex')).toBe('0')
    const progress = createScreenProgress(document, { screen: identifier('load'), label: message('Loading'), now: numberValue(-1) })
    expect(element(progress.root).getAttribute('aria-valuenow')).toBe('0')
    updateScreenProgress(progress, numberValue(101))
    expect(element(progress.root).getAttribute('aria-valuenow')).toBe('100')
  })
  it('rejects invalid identifiers, asset sources, indices and numbers', () => {
    expect(() => identifier('')).toThrow()
    expect(() => asset('')).toThrow()
    expect(() => indexValue(-1)).toThrow()
    expect(() => indexValue(0.5)).toThrow()
    expect(() => numberValue(Infinity)).toThrow()
  })

  it('creates native controls, names and state projections', () => {
    const button = createScreenButton(document, { screen: identifier('S01'), name: identifier('play'), text: message('Play'), variant: 'primary' })
    expect(button.root).toBeInstanceOf(HTMLButtonElement)
    expect(element(button.root).getAttribute('data-testid')).toBe('btn-S01-play')
    expect(element(createKeyCap(document, message('E'))).getAttribute('aria-hidden')).toBe('true')
    const panel = element(createScreenPanel(document, identifier('S01'), identifier('title')))
    expect(panel.getAttribute('role')).toBe('dialog')
    expect(panel.getAttribute('aria-labelledby')).toBe('title')
    const icon = element(createScreenItemIcon(document, asset('/icon.png'), numberValue(3)))
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.style.width).toBe('48px')
    const slot = element(createScreenSlot(document, { region: identifier('hotbar'), index: indexValue(1), hud: true }).root)
    expect(slot.getAttribute('data-testid')).toBe('slot-hotbar-1')
    expect(slot.style.width).toBe('56px')
    const toggle = createScreenToggle(document, { key: identifier('music'), label: message('Music'), checked: false })
    updateScreenToggle(toggle, true)
    expect(element(toggle.root).getAttribute('aria-checked')).toBe('true')
    const toggleNode = buttonElement(toggle.root)
    toggleNode.click()
    expect(element(toggle.root).getAttribute('aria-checked')).toBe('false')
    const slider = createScreenSlider(document, { key: identifier('volume'), label: message('Volume'), min: numberValue(0), max: numberValue(100), value: numberValue(50) })
    updateScreenSlider(slider, numberValue(70))
    expect(slider.input.value).toBe('70')
    expect(slider.value.textContent).toBe('70')
    const group = createScreenSegmented(document, { key: identifier('mode'), label: message('Mode'), choices: ['One', 'Two'].map((choice) => message(choice)), selected: indexValue(0) })
    updateScreenSegmented(group, indexValue(1))
    expect(element(group.options[1]).getAttribute('aria-checked')).toBe('true')
    const progress = createScreenProgress(document, { screen: identifier('S04'), label: message('Loading'), now: numberValue(25) })
    updateScreenProgress(progress, numberValue(50))
    expect(element(progress.root).getAttribute('aria-valuenow')).toBe('50')
    expect(element(progress.steps).tagName).toBe('OL')
    expect(element(createScreenToast(document, { kind: identifier('failure'), text: message('Failed'), failure: true })).getAttribute('role')).toBe('alert')
    const queue = createScreenToastQueue(document)
    for (const text of ['one', 'two', 'three', 'four']) {
      pushScreenToast(queue, createScreenToast(document, { kind: identifier(text), text: message(text), failure: false }))
    }
    expect(element(queue.root).children).toHaveLength(3)
    expect(element(queue.root).textContent).toBe('twothreefour')
    const reason = element(createScreenReason(document, button.root, { id: identifier('reason'), text: message('Unavailable') }))
    expect(reason.textContent).toBe('Unavailable')
    expect(element(button.root).getAttribute('aria-describedby')).toBe('reason')
    const dialog = createScreenDialog(document, button.root, { name: identifier('leave'), labelId: identifier('title') })
    document.body.appendChild(element(dialog.root))
    focusScreenDialog(dialog)
    expect(document.activeElement).toBe(button.root)
    expect(element(dialog.root).getAttribute('role')).toBe('alertdialog')
  })

  it('shows tooltip after 300 ms and detaches listeners on disposal', () => {
    vi.useFakeTimers()
    const target = document.createElement('button')
    const tooltip = createScreenTooltip(document, target, { id: identifier('tip'), text: message('Details') })
    target.dispatchEvent(new Event('mouseenter'))
    vi.advanceTimersByTime(299)
    expect(element(tooltip.root).hasAttribute('hidden')).toBe(true)
    vi.advanceTimersByTime(1)
    expect(element(tooltip.root).hasAttribute('hidden')).toBe(false)
    tooltip.dispose()
    target.dispatchEvent(new Event('mouseenter'))
    vi.advanceTimersByTime(300)
    expect(element(tooltip.root).hasAttribute('hidden')).toBe(true)
    expect(target.hasAttribute('aria-describedby')).toBe(false)
  })

  it('renders alternate component states and tracks input', () => {
    const panel = element(createScreenPanel(document, identifier('settings')))
    setScreenIdentity(panel, identifier('settings'), identifier('open'))
    expect(panel.getAttribute('data-screen')).toBe('settings')
    expect(panel.getAttribute('data-screen-state')).toBe('open')
    expect(panel.hasAttribute('role')).toBe(false)
    expect(element(createScreenSlot(document, { region: identifier('inventory'), index: indexValue(0), hud: false }).root).style.width).toBe('48px')
    expect(element(createScreenButton(document, { screen: identifier('settings'), name: identifier('cancel'), text: message('Cancel'), variant: 'secondary' }).root).style.minHeight).toBe('48px')
    const slider = createScreenSlider(document, { key: identifier('sound'), label: message('Sound'), min: numberValue(0), max: numberValue(100), value: numberValue(20) })
    slider.input.value = '60'
    element(slider.input).dispatchEvent(new Event('input'))
    expect(slider.value.textContent).toBe('60')
  })

  it('moves segmented selection by click and arrow keys', () => {
    const group = createScreenSegmented(document, { key: identifier('mode'), label: message('Mode'), choices: ['One', 'Two', 'Three'].map((choice) => message(choice)), selected: indexValue(0) })
    const first = buttonElement(group.options[0])
    const second = buttonElement(group.options[1])
    document.body.appendChild(element(group.root))
    second.click()
    expect(second.getAttribute('aria-checked')).toBe('true')
    for (const key of ['ArrowRight', 'ArrowDown']) {
      first.dispatchEvent(new KeyboardEvent('keydown', { key }))
      expect(second.getAttribute('aria-checked')).toBe('true')
    }
    for (const key of ['ArrowLeft', 'ArrowUp']) {
      first.dispatchEvent(new KeyboardEvent('keydown', { key }))
      expect(element(group.options[2]).getAttribute('aria-checked')).toBe('true')
    }
    first.dispatchEvent(new KeyboardEvent('keydown', { key: identifier('Tab') }))
    first.dispatchEvent(new Event('keydown'))
    expect(element(group.options[2]).getAttribute('aria-checked')).toBe('true')
  })

  it('keeps a tooltip visible while either focus or hover remains', () => {
    vi.useFakeTimers()
    const target = document.createElement('button')
    const tooltip = createScreenTooltip(document, target, { id: identifier('tip'), text: message('Details') })
    target.dispatchEvent(new Event('focus'))
    target.dispatchEvent(new Event('mouseenter'))
    vi.advanceTimersByTime(300)
    target.dispatchEvent(new Event('mouseleave'))
    expect(element(tooltip.root).hasAttribute('hidden')).toBe(false)
    target.dispatchEvent(new Event('mouseenter'))
    target.dispatchEvent(new Event('blur'))
    expect(element(tooltip.root).hasAttribute('hidden')).toBe(false)
    target.dispatchEvent(new Event('mouseleave'))
    expect(element(tooltip.root).hasAttribute('hidden')).toBe(true)
    target.dispatchEvent(new Event('focus'))
    target.dispatchEvent(new Event('blur'))
    vi.advanceTimersByTime(300)
    expect(element(tooltip.root).hasAttribute('hidden')).toBe(true)
    tooltip.dispose()
  })
})
