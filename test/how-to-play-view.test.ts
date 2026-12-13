// @vitest-environment jsdom
import { messageText as text, quantity as count } from '../src/application/screen-text'
import { describe, expect, it, vi } from 'vitest'
import { applyUiLanguage } from '../src/application/ui-localization'
import { createHowToPlayView, HOW_TO_PLAY_TABS, type HowToPlayModel } from '../src/application/how-to-play-view'

const model: HowToPlayModel = {
  keys: { chat: text('T'), drop: text('Q'), hotbar: text('1–9'), hud: text('F1'), inventory: text('E'), jump: text('Space'), mine: text('LMB'), move: text('WASD'), pick: text('MMB'), sneak: text('Shift'), sprint: text('Ctrl'), use: text('RMB'), view: text('F5') },
  rules: { breedMin: count(5), iframeSecs: count(0.5), sleepSecs: count(5), sprintMin: count(7), warnSecs: count(45) },
  tab: 'basics',
}
const setup = () => {
  document.body.replaceChildren()
  const callbacks = { back: vi.fn(), selectTab: vi.fn() }
  const view = createHowToPlayView(document, document.body, callbacks)
  return { callbacks, document, view }
}
const tab = (_document: Document, name: string) => document.querySelector<HTMLButtonElement>(`[data-testid="tab-S16-${name}"]`)

const screenRoot = (document: Document): HTMLElement | null => document.querySelector<HTMLElement>('[data-screen="S16"]')

describe('how to play view', () => {
  it('generates one key card per action from the current bindings', () => {
    const { document, view } = setup()
    expect(screenRoot(document)?.hidden).toBe(true)
    view.render(model)
    expect(screenRoot(document)?.hidden).toBe(false)
    expect(screenRoot(document)?.getAttribute('data-screen')).toBe('S16')
    const cards = [...document.querySelectorAll('kbd')].map((element) => element.textContent)
    expect(cards).toEqual(['WASD', 'Space', 'Ctrl', 'Shift', 'LMB', 'RMB', 'MMB', 'E', 'Q', '1–9', 'T', 'F5', 'F1'])
    expect(tab(document, 'basics')?.getAttribute('aria-selected')).toBe('true')
    expect(tab(document, 'basics')?.getAttribute('tabindex')).toBe('0')
    expect(tab(document, 'survive')?.getAttribute('tabindex')).toBe('-1')
    expect(document.querySelector('ul')?.hidden).toBe(false)
    expect([...document.querySelectorAll<HTMLElement>('li')].every((item) => item.hidden)).toBe(true)
  })

  it('quotes rule constants on the first-night page and removes them on other pages', () => {
    const { document, view } = setup()
    view.render({ ...model, tab: 'survive' })
    const items = [...document.querySelectorAll<HTMLElement>('li')].filter((item) => !item.hidden).map((item) => item.textContent)
    expect(items).toHaveLength(7)
    expect(items[5]).toContain('45')
    expect(items[6]).toContain('5')
    expect(document.querySelector<HTMLElement>('[role="tabpanel"] div')?.hidden).toBe(true)
    view.render({ ...model, tab: 'travel' })
    expect([...document.querySelectorAll<HTMLElement>('li')].filter((item) => !item.hidden)).toHaveLength(1)
    applyUiLanguage(document.body, 'ja')
    expect([...document.querySelectorAll<HTMLElement>('li')].filter((item) => item.textContent !== '')).toHaveLength(1)
    expect(HOW_TO_PLAY_TABS).toHaveLength(6)
  })

  it('selects tabs by click and arrow keys, and returns to the caller', () => {
    const { callbacks, document, view } = setup()
    view.render(model)
    tab(document, 'craft')?.click()
    expect(callbacks.selectTab).toHaveBeenLastCalledWith('craft')
    const view2 = tab(document, 'basics')
    view2?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowLeft' }))
    expect(callbacks.selectTab).toHaveBeenLastCalledWith('travel')
    view2?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight' }))
    expect(callbacks.selectTab).toHaveBeenLastCalledWith('survive')
    const calls = callbacks.selectTab.mock.calls.length
    view2?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'a' }))
    view2?.dispatchEvent(new Event('keydown'))
    expect(callbacks.selectTab.mock.calls).toHaveLength(calls)
    document.querySelector<HTMLButtonElement>('[data-testid="btn-S16-back"]')?.click()
    expect(callbacks.back).toHaveBeenCalledTimes(1)
    view.render(undefined)
    expect(screenRoot(document)?.hidden).toBe(true)
    view.destroy()
  })
})
