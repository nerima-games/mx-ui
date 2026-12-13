import { JSDOM } from 'jsdom'
import { required } from './helpers/lane-a-dom.js'
import { describe, expect, it, vi } from 'vitest'
import { createCreateWorldView } from '../src/application/create-world-view'

describe('create world', () => {
  it('validates the seed and submits the selected world settings', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const onCreateWorld = vi.fn()
    const onBack = vi.fn()
    const view = createCreateWorldView(document, document.body, { existingNames: [], onCreateWorld, onBack })
    const seed = required(document.querySelector<HTMLInputElement>('[data-testid="input-S02-seed"]'))
    const submit = required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S02-create"]'))
    const radios = document.querySelectorAll<HTMLButtonElement>('[role="radio"]')
    required(radios[1]).click()
    required(radios[5]).click()
    required(radios[7]).click()
    seed.value = '9007199254740992'
    submit.click()
    expect(seed.getAttribute('aria-invalid')).toBe('true')
    expect(onCreateWorld).not.toHaveBeenCalled()
    seed.value = '42'
    seed.dispatchEvent(new (required(document.defaultView).Event)('input'))
    expect(seed.hasAttribute('aria-invalid')).toBe(false)
    submit.click()
    expect(onCreateWorld).toHaveBeenCalledWith(expect.objectContaining({ mode: 'creative', difficulty: 'hard', worldType: 'flat', seed: { kind: 'fixed', value: 42 } }))
    view.destroy()
    expect(document.querySelector('[data-screen="S02"]')?.hasAttribute('hidden')).toBe(true)
  })

  it('validates the name, submits once on Enter, and passes bonus chest through the request', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const onCreateWorld = vi.fn()
    createCreateWorldView(document, document.body, { existingNames: ['New World'], onCreateWorld, onBack: vi.fn() })
    const input = required(document.querySelector<HTMLInputElement>('[data-testid="input-S02-name"]'))
    const submit = required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S02-create"]'))
    expect(input.value).toBe('New World (2)')
    for (const [length, disabled] of [[32, false], [33, true]] as const) {
      input.value = 'x'.repeat(length)
      input.dispatchEvent(new (required(document.defaultView).Event)('input'))
      expect(submit.disabled).toBe(disabled)
    }
    input.value = ''
    input.dispatchEvent(new (required(document.defaultView).Event)('input'))
    expect(submit.disabled).toBe(true)
    expect(document.getElementById(required(submit.getAttribute('aria-describedby')))?.textContent).toContain('Enter a world name')
    input.dispatchEvent(new (required(document.defaultView).KeyboardEvent)('keydown', { key: 'Enter' }))
    input.value = 'x'.repeat(65)
    input.dispatchEvent(new (required(document.defaultView).Event)('input'))
    expect(submit.disabled).toBe(true)
    input.dispatchEvent(new (required(document.defaultView).KeyboardEvent)('keydown', { key: 'Escape' }))
    input.value = 'Mountain'
    input.dispatchEvent(new (required(document.defaultView).Event)('input'))
    required(document.querySelector<HTMLButtonElement>('[role="switch"]')).click()
    input.dispatchEvent(new (required(document.defaultView).KeyboardEvent)('keydown', { key: 'Enter' }))
    submit.click()
    input.dispatchEvent(new (required(document.defaultView).KeyboardEvent)('keydown', { key: 'Enter' }))
    expect(onCreateWorld).toHaveBeenCalledTimes(1)
    expect(onCreateWorld).toHaveBeenCalledWith(expect.objectContaining({ name: 'Mountain', mode: 'survival', difficulty: 'normal', bonusChest: true }))
  })
})
