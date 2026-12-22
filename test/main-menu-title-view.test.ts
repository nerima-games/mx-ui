import { JSDOM } from 'jsdom'
import { required } from './helpers/lane-a-dom.js'
import { describe, expect, it, vi } from 'vitest'
import { applyUiLanguage } from '../src/application/ui-localization'
import { createMainMenuTitleView } from '../src/application/main-menu-title-view'
import { asWorldId, asWorldNameText } from './helpers/ui3-brand-values'

describe('title', () => {
  it('switches language and explains an incompatible world in Japanese', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const language = vi.fn()
    const view = createMainMenuTitleView(document, document.body, { create: vi.fn(), load: vi.fn(), worlds: vi.fn(), multiplayer: vi.fn(), settings: vi.fn(), help: vi.fn(), language })
    const languageButton = required([...document.querySelectorAll('button')].find((button) => button.textContent === '日本語 · English'))
    languageButton.click()
    expect(language).toHaveBeenCalledWith('ja')
    applyUiLanguage(document.body, 'ja')
    languageButton.click()
    expect(language).toHaveBeenLastCalledWith('en')
    view.render([{ sessionId: asWorldId('a'), name: asWorldNameText('World'), access: 'too-new' }])
    expect(document.body.textContent).toContain('この版では開けません')
    view.destroy()
  })

  it('chooses the primary action from the latest world without network inputs', () => {
    const { document } = new JSDOM('<!doctype html><body></body>').window
    const create = vi.fn()
    const load = vi.fn()
    const view = createMainMenuTitleView(document, document.body, { create, load, worlds: vi.fn(), multiplayer: vi.fn(), settings: vi.fn(), help: vi.fn() })
    const world = { sessionId: asWorldId('a'), name: asWorldNameText('World') }
    const primary = required(document.querySelector<HTMLButtonElement>('[data-testid="btn-S01-primary"]'))
    view.render([])
    expect(document.querySelector('input')).toBeNull()
    expect(view.root).toHaveProperty('textContent', expect.stringContaining('New World'))
    primary.click()
    expect(create).toHaveBeenCalledTimes(1)
    view.render([world])
    expect(primary.textContent).toBe('Continue')
    primary.click()
    expect(load).toHaveBeenCalledWith(world)
    view.render([{ ...world, access: 'needs-recovery' }])
    expect(primary.textContent).toContain('Recover')
    view.render([{ ...world, access: 'locked' }])
    expect(primary.textContent).toBe('New World')
    primary.click()
    expect(create).toHaveBeenCalledTimes(2)
    view.render([{ ...world, access: 'too-new' }])
    expect(primary.disabled).toBe(true)
    expect(view.root.textContent).toContain("Can't open in this version")
    primary.click()
    expect(load).toHaveBeenCalledTimes(1)
  })
})

describe('title keyboard', () => {
  const mountTitle = () => {
    const { window } = new JSDOM('<!doctype html><body></body>')
    const { document } = window
    const view = createMainMenuTitleView(document, document.body, { create: vi.fn(), load: vi.fn(), worlds: vi.fn(), multiplayer: vi.fn(), settings: vi.fn(), help: vi.fn() })
    const press = (key: string): boolean => required(document.activeElement).dispatchEvent(new window.KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
    const focused = (): string | null | undefined => document.activeElement?.textContent
    return { document, focused, press, view }
  }

  it('starts on the primary button and walks the usable buttons with the arrows', () => {
    const { focused, press, view } = mountTitle()
    view.render([])
    expect(focused()).toBe('New World')
    const seen = [focused()]
    for (let step = 0; step < 5; step += 1) {
      expect(press('ArrowDown')).toBe(false)
      seen.push(focused())
    }
    expect(new Set(seen).size).toBe(5)
    expect(focused()).toBe('New World')
    expect(press('ArrowUp')).toBe(false)
    expect(focused()).toBe(seen[4])
    expect(press('a')).toBe(true)
  })

  it('does not take focus back on a later render', () => {
    const { focused, press, view } = mountTitle()
    view.render([])
    press('ArrowDown')
    const moved = focused()
    view.render([])
    expect(focused()).toBe(moved)
  })
})
