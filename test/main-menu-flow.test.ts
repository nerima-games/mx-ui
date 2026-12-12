import { JSDOM } from 'jsdom'
import { required } from './helpers/lane-a-dom.js'
import { describe, expect, it, vi } from 'vitest'
import { createMainMenuFlow } from '../src/application/main-menu-flow'
import { asWorldId, asWorldNameText } from './helpers/ui3-brand-values'

describe('main menu flow', () => {
  it('opens creation in one click and passes the request to the existing callback', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const onCreateWorld = vi.fn(() => {
      expect(document.querySelector('[data-screen="S04"]')?.hasAttribute('hidden')).toBe(false)
    })
    const view = createMainMenuFlow(document, document.body, { callbacks: { onCreateWorld }, onHelp: vi.fn() })
    view.render([])
    required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S01-primary"]')).click()
    expect(document.querySelector('[data-screen="S01"]')?.hasAttribute('hidden')).toBe(true)
    expect(document.querySelector('[data-screen="S02"]')?.hasAttribute('hidden')).toBe(false)
    required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S02-create"]')).click()
    expect(onCreateWorld).toHaveBeenCalledTimes(1)
    expect(onCreateWorld).toHaveBeenCalledWith(expect.objectContaining({ mode: 'survival', difficulty: 'normal' }))
    expect(document.querySelector('[data-screen="S02"]')?.hasAttribute('hidden')).toBe(true)
  })

  it('continues the most recently played world even when input is unsorted', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const onLoadWorld = vi.fn()
    const view = createMainMenuFlow(document, document.body, { callbacks: { onLoadWorld }, onHelp: vi.fn() })
    const older = { sessionId: asWorldId('older'), name: asWorldNameText('Older'), lastPlayed: 1 }
    const newer = { sessionId: asWorldId('newer'), name: asWorldNameText('Newer'), lastPlayed: 2 }
    view.render([older, newer])
    required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S01-primary"]')).click()
    expect(onLoadWorld).toHaveBeenCalledWith(newer)
  })
})
