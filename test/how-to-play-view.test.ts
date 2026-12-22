// @vitest-environment jsdom
import { messageText as text, quantity as count } from '../src/application/screen-text'
import { describe, expect, it, vi } from 'vitest'
import { PALETTE_VAR } from '../src/application/palette-css'
import { quantity as exportedQuantity } from '../src/index'
import { SCREEN_STRINGS, type ScreenStringKey } from '../src/screens/strings'
import { applyUiLanguage } from '../src/application/ui-localization'
import { createHowToPlayView, HELP_KEY_ACTIONS, HOW_TO_PLAY_TABS, type HowToPlayModel } from '../src/application/how-to-play-view'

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

  const EXPECTED_PAGES: Readonly<Record<HowToPlayModel['tab'], ReadonlyArray<ScreenStringKey>>> = {
    animals: ['help.animals'],
    basics: [],
    craft: ['help.firstNight.2', 'help.firstNight.4', 'help.firstNight.5'],
    fight: ['help.iframes', 'help.sprintRule'],
    survive: ['help.firstNight.1', 'help.firstNight.2', 'help.firstNight.3', 'help.firstNight.4', 'help.firstNight.5', 'help.firstNight.6', 'help.sleepRule'],
    travel: ['help.netherEnd'],
  }
  const fill = (template: string): string => Object.entries(model.rules).reduce((current, [name, value]) => current.replaceAll(`{${name}}`, String(value)), template)

  it('writes the body of every tab in order, in both languages', () => {
    const { document, view } = setup()
    for (const language of ['en', 'ja'] as const) {
      applyUiLanguage(document.body, language)
      for (const { tab: name } of HOW_TO_PLAY_TABS) {
        view.render({ ...model, tab: name })
        const lines = [...document.querySelectorAll<HTMLElement>('li')].filter((item) => !item.hidden).map((item) => item.textContent)
        expect(lines, `${name} ${language}`).toEqual(EXPECTED_PAGES[name].map((key) => fill(SCREEN_STRINGS[key][language])))
      }
    }
  })

  it('labels each key card with its own action name, in order', () => {
    const { document, view } = setup()
    view.render(model)
    const labels = [...document.querySelectorAll('kbd')].map((element) => element.previousElementSibling?.textContent)
    expect(labels).toEqual(HELP_KEY_ACTIONS.map((action) => SCREEN_STRINGS[`help.key.${action}`].en))
    expect(labels.every((label) => typeof label === 'string' && label !== '')).toBe(true)
  })

  it('moves focus with each arrow press so repeated presses keep advancing', () => {
    const { callbacks, document, view } = setup()
    callbacks.selectTab.mockImplementation((next: HowToPlayModel['tab']) => view.render({ ...model, tab: next }))
    view.render(model)
    tab(document, 'basics')?.focus()
    for (const expected of ['survive', 'craft', 'animals'] as const) {
      document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowRight' }))
      expect(document.activeElement).toBe(tab(document, expected))
      expect(tab(document, expected)?.getAttribute('aria-selected')).toBe('true')
    }
    document.activeElement?.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, key: 'ArrowLeft' }))
    expect(document.activeElement).toBe(tab(document, 'craft'))
  })

  it('shows which tab is selected, and gives the page a solid ground and a real title', () => {
    const { document, view } = setup()
    view.render({ ...model, tab: 'fight' })
    expect(tab(document, 'fight')?.style.fontWeight).toBe('700')
    expect(tab(document, 'basics')?.style.fontWeight).toBe('400')
    expect(tab(document, 'fight')?.style.getPropertyValue('border-bottom')).toContain(PALETTE_VAR.statusWarn)
    expect(tab(document, 'basics')?.style.getPropertyValue('border-bottom')).toContain('transparent')
    expect(screenRoot(document)?.style.getPropertyValue('background-color')).toBe(PALETTE_VAR.surface)
    expect(screenRoot(document)?.style.fontFamily).toContain('Noto Sans JP')
    const title = document.getElementById(screenRoot(document)?.getAttribute('aria-labelledby') ?? 'missing')
    expect(title?.textContent).toBe(SCREEN_STRINGS['help.title'].en)
    expect(title?.style.fontFamily).toContain('DotGothic16')
    expect(document.querySelector<HTMLElement>('[data-testid="btn-S16-back"]')?.style.getPropertyValue('background-color')).toBe(PALETTE_VAR.surfaceRaised)
  })

  it('lets a host build the quantities the view needs from the public entry', () => {
    expect(exportedQuantity(45)).toBe(45)
  })
})

describe('how to play view: actions without a key', () => {
  it('shows no card for an action the host gives no key, and shows it again when it does', () => {
    const { document, view } = setup()
    const { drop, view: camera, ...keys } = model.keys
    view.render({ ...model, keys })
    const cards = () => [...document.querySelectorAll<HTMLElement>('kbd')].map((element) => element.parentElement)
    const hidden = cards().filter((card) => card?.hidden === true)
    expect(hidden).toHaveLength(2)
    expect(hidden.map((card) => card?.style.display)).toEqual(['none', 'none'])
    view.render({ ...model, keys: { ...keys, drop, view: camera } })
    expect(cards().filter((card) => card?.hidden === true)).toHaveLength(0)
    expect(cards().every((card) => card?.style.display === 'flex')).toBe(true)
  })
})
