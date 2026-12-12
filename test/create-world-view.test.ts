import { JSDOM } from 'jsdom'
import { required } from './helpers/lane-a-dom.js'
import { describe, expect, it, vi } from 'vitest'
import { createCreateWorldView } from '../src/application/create-world-view'

describe('create world', () => {
  it('validates the name, submits once on Enter, and passes bonus chest through the request', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const onCreateWorld = vi.fn()
    createCreateWorldView(document, document.body, { existingNames: ['New World'], onCreateWorld, onBack: vi.fn() })
    const input = required(document.querySelector<HTMLInputElement>('[data-testid="input-S02-name"]'))
    const submit = required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S02-create"]'))
    expect(input.value).toBe('New World (2)')
    input.value = ''
    input.dispatchEvent(new (required(document.defaultView).Event)('input'))
    expect(submit.disabled).toBe(true)
    expect(document.getElementById(required(submit.getAttribute('aria-describedby')))?.textContent).toContain('Enter a world name')
    input.value = 'Mountain'
    input.dispatchEvent(new (required(document.defaultView).Event)('input'))
    required(document.querySelector<HTMLButtonElement>('[role="switch"]')).click()
    input.dispatchEvent(new (required(document.defaultView).KeyboardEvent)('keydown', { key: 'Enter' }))
    submit.click()
    expect(onCreateWorld).toHaveBeenCalledTimes(1)
    expect(onCreateWorld).toHaveBeenCalledWith(expect.objectContaining({ name: 'Mountain', mode: 'survival', difficulty: 'normal', bonusChest: true }))
  })
})
