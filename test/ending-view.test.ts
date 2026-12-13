// @vitest-environment jsdom
import { messageText as text, quantity as count } from '../src/application/screen-text'
import { describe, expect, it, vi } from 'vitest'
import { applyUiLanguage } from '../src/application/ui-localization'
import { createEndingView } from '../src/application/ending-view'
import { SCREEN_STRINGS } from '../src/screens/strings'

const model = { blocksMined: count(4812), days: count(12), deaths: count(3), playTime: text('9:41:07') }

const screenRoot = (document: Document): HTMLElement | null => document.querySelector<HTMLElement>('[data-screen="S26"]')

describe('ending view', () => {
  it('shows the story, the four statistics, and both exits without closing on Escape', () => {
    document.body.replaceChildren()
    const callbacks = { openCredits: vi.fn(), returnToOverworld: vi.fn() }
    const view = createEndingView(document, document.body, callbacks)
    expect(screenRoot(document)?.hidden).toBe(true)
    view.render(model)
    expect(screenRoot(document)?.hidden).toBe(false)
    expect(screenRoot(document)?.getAttribute('data-screen')).toBe('S26')
    expect(document.querySelector('h1')?.textContent).toBe(SCREEN_STRINGS['ending.heading'].en)
    expect(document.querySelectorAll('p')).toHaveLength(9)
    expect(document.querySelector('[data-testid="stats-S26"]')?.textContent).toBe('Played 9:41:07 · 12 days · 4812 blocks mined · 3 deaths')
    expect(document.activeElement).toBe(document.querySelector('[data-testid="btn-S26-return"]'))
    document.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))
    expect(screenRoot(document)?.hidden).toBe(false)
    document.querySelector<HTMLButtonElement>('[data-testid="btn-S26-return"]')?.click()
    document.querySelector<HTMLButtonElement>('[data-testid="btn-S26-credits"]')?.click()
    expect(callbacks.returnToOverworld).toHaveBeenCalledTimes(1)
    expect(callbacks.openCredits).toHaveBeenCalledTimes(1)
  })

  it('uses the singular day sentence, follows the language, and hides on reset or destroy', () => {
    document.body.replaceChildren()
    const view = createEndingView(document, document.body, { openCredits: vi.fn(), returnToOverworld: vi.fn() })
    view.render({ ...model, days: count(1) })
    expect(document.body.textContent).toContain(SCREEN_STRINGS['ending.p4.one'].en)
    applyUiLanguage(document.body, 'ja')
    expect(document.body.textContent).toContain(SCREEN_STRINGS['ending.p4.one'].ja)
    view.render(model)
    expect(document.body.textContent).toContain('あれから 12 日。')
    view.render(undefined)
    expect(screenRoot(document)?.hidden).toBe(true)
    view.render(model)
    view.destroy()
    expect(screenRoot(document)?.hidden).toBe(true)
  })
})
