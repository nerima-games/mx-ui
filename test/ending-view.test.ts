// @vitest-environment jsdom
import { messageText as text, quantity as count } from '../src/application/screen-text'
import { describe, expect, it, vi } from 'vitest'
import { PALETTE_VAR } from '../src/application/palette-css'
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

  it('writes the eight paragraphs in order and links the dialog to its heading', () => {
    document.body.replaceChildren()
    const view = createEndingView(document, document.body, { openCredits: vi.fn(), returnToOverworld: vi.fn() })
    view.render(model)
    const paragraphs = [...document.querySelectorAll('p')].slice(0, 8).map((element) => element.textContent)
    const keys = ['ending.p1', 'ending.p2', 'ending.p3', 'ending.p4', 'ending.p5', 'ending.p6', 'ending.p7', 'ending.p8'] as const
    const expected = keys.map((key) => SCREEN_STRINGS[key].en.replaceAll('{days}', '12'))
    expect(paragraphs).toEqual(expected)
    const heading = document.getElementById(screenRoot(document)?.getAttribute('aria-labelledby') ?? 'missing')
    expect(heading?.textContent).toBe(SCREEN_STRINGS['ending.heading'].en)
    expect(heading?.style.fontFamily).toContain('DotGothic16')
  })

  it('has a solid ground, bounded by the safe area, with styled exits', () => {
    document.body.replaceChildren()
    const view = createEndingView(document, document.body, { openCredits: vi.fn(), returnToOverworld: vi.fn() })
    view.render(model)
    const root = screenRoot(document)
    expect(root?.style.getPropertyValue('background-color')).toBe(PALETTE_VAR.loadingBackground)
    expect(root?.style.height).toContain('--mx-ui-safe-area-top')
    expect(root?.style.height).toContain('--mx-ui-safe-area-bottom')
    for (const name of ['return', 'credits']) {
      const button = document.querySelector<HTMLElement>(`[data-testid="btn-S26-${name}"]`)
      expect(button?.style.getPropertyValue('background-color')).toBe(PALETTE_VAR.surfaceRaised)
      expect(button?.style.minHeight).toBe('56px')
    }
  })

  it('moves focus once without scrolling, and keeps it where the player put it on re-render', () => {
    document.body.replaceChildren()
    const spy = vi.spyOn(HTMLElement.prototype, 'focus')
    const view = createEndingView(document, document.body, { openCredits: vi.fn(), returnToOverworld: vi.fn() })
    view.render(model)
    expect(spy).toHaveBeenCalledTimes(1)
    expect(spy).toHaveBeenLastCalledWith({ preventScroll: true })
    const credits = document.querySelector<HTMLButtonElement>('[data-testid="btn-S26-credits"]')
    credits?.focus()
    view.render({ ...model, deaths: count(4) })
    expect(document.activeElement).toBe(credits)
    view.render(undefined)
    view.render(model)
    expect(document.activeElement).toBe(document.querySelector('[data-testid="btn-S26-return"]'))
    spy.mockRestore()
  })
})
