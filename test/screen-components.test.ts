// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { createKeyCap, createScreenButton, createScreenDialog, createScreenItemIcon, createScreenPanel, createScreenProgress, createScreenReason, createScreenSlider, createScreenSlot, createScreenToast, createScreenToastQueue, createScreenToggle, focusScreenDialog, pushScreenToast, updateScreenProgress, updateScreenSlider, updateScreenToggle } from '../src/screens/components'
import { createScreenSegmented, createScreenTooltip, updateScreenSegmented } from '../src/screens/interactions'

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
  it('creates native controls, names and state projections', () => {
    const button = createScreenButton(document, { screen: 'S01', name: 'play', text: 'Play', variant: 'primary' })
    expect(button.root).toBeInstanceOf(HTMLButtonElement)
    expect(element(button.root).getAttribute('data-testid')).toBe('btn-S01-play')
    expect(element(createKeyCap(document, 'E')).getAttribute('aria-hidden')).toBe('true')
    const panel = element(createScreenPanel(document, 'S01', 'title'))
    expect(panel.getAttribute('role')).toBe('dialog')
    expect(panel.getAttribute('aria-labelledby')).toBe('title')
    const icon = element(createScreenItemIcon(document, '/icon.png', 3))
    expect(icon.getAttribute('aria-hidden')).toBe('true')
    expect(icon.style.width).toBe('48px')
    const slot = element(createScreenSlot(document, { region: 'hotbar', index: 1, hud: true }).root)
    expect(slot.getAttribute('data-testid')).toBe('slot-hotbar-1')
    expect(slot.style.width).toBe('56px')
    const toggle = createScreenToggle(document, { key: 'music', label: 'Music', checked: false })
    updateScreenToggle(toggle, true)
    expect(element(toggle.root).getAttribute('aria-checked')).toBe('true')
    const toggleNode = buttonElement(toggle.root)
    toggleNode.click()
    expect(element(toggle.root).getAttribute('aria-checked')).toBe('false')
    const slider = createScreenSlider(document, { key: 'volume', label: 'Volume', min: 0, max: 100, value: 50 })
    updateScreenSlider(slider, 70)
    expect(slider.input.value).toBe('70')
    expect(slider.value.textContent).toBe('70')
    const group = createScreenSegmented(document, { key: 'mode', label: 'Mode', choices: ['One', 'Two'], selected: 0 })
    updateScreenSegmented(group, 1)
    expect(element(group.options[1]).getAttribute('aria-checked')).toBe('true')
    const progress = createScreenProgress(document, { screen: 'S04', label: 'Loading', now: 25 })
    updateScreenProgress(progress, 50)
    expect(element(progress.root).getAttribute('aria-valuenow')).toBe('50')
    expect(element(progress.steps).tagName).toBe('OL')
    expect(element(createScreenToast(document, { kind: 'failure', text: 'Failed', failure: true })).getAttribute('role')).toBe('alert')
    const queue = createScreenToastQueue(document)
    for (const text of ['one', 'two', 'three', 'four']) {
      pushScreenToast(queue, createScreenToast(document, { kind: text, text, failure: false }))
    }
    expect(element(queue.root).children).toHaveLength(3)
    expect(element(queue.root).textContent).toBe('twothreefour')
    const reason = element(createScreenReason(document, button.root, { id: 'reason', text: 'Unavailable' }))
    expect(reason.textContent).toBe('Unavailable')
    expect(element(button.root).getAttribute('aria-describedby')).toBe('reason')
    const dialog = createScreenDialog(document, button.root, { name: 'leave', labelId: 'title' })
    document.body.appendChild(element(dialog.root))
    focusScreenDialog(dialog)
    expect(document.activeElement).toBe(button.root)
    expect(element(dialog.root).getAttribute('role')).toBe('alertdialog')
  })

  it('shows tooltip after 300 ms and detaches listeners on disposal', () => {
    vi.useFakeTimers()
    const target = document.createElement('button')
    const tooltip = createScreenTooltip(document, target, { id: 'tip', text: 'Details' })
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
})
