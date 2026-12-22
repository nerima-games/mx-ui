// @vitest-environment jsdom
import { messageText as text, quantity as count } from '../src/application/screen-text'
import { type SettingChange, type SettingsScreenModel, createSettingsScreenView } from '../src/application/settings-screen-view'
import { describe, expect, it, vi } from 'vitest'
import { PALETTE_VAR } from '../src/application/palette-css'
import { SCREEN_STRINGS } from '../src/screens/strings'
import { SETTINGS_ITEMS } from '../src/application/settings-screen-items'
import { applyUiLanguage } from '../src/application/ui-localization'

const common = {
  choices: { colorblind: 'none', difficulty: 'normal', language: 'en', quality: 'high', uiScale: 'm' },
  conflict: null,
  difficultyLocked: false,
  gamepadConnected: false,
  keys: [
    { action: text('Move forward'), conflict: false, key: text('W'), listening: false },
    { action: text('Jump'), conflict: false, key: text(''), listening: false },
    { action: text('Sneak'), conflict: true, key: text('Shift'), listening: false },
    { action: text('Sprint'), conflict: false, key: text(''), listening: true },
  ],
  query: text(''),
  saved: true,
  sliders: { brightness: count(50), deadzone: count(10), fov: count(70), renderDistance: count(8), renderScale: count(100), sensitivity: count(100), stickSensitivity: count(100), volAmbient: count(70), volMaster: count(80), volMusic: count(60), volSfx: count(90) },
  suggestedDistance: count(8),
  toggles: { adaptive: true, captions: false, clouds: true, fullscreen: false, hintsGoals: true, invertY: false, reduceFlashing: false, reduceMotion: false, showFps: false, viewBob: true },
} as const
type Extra = Partial<Omit<SettingsScreenModel, 'from' | 'tab'>>
const paused = (tab: 'video' | 'audio' | 'controls' | 'a11y' | 'lang' | 'game' = 'video', extra: Extra = {}): SettingsScreenModel => ({ ...common, ...extra, from: 'pause', tab })
const titled = (tab: 'video' | 'audio' | 'controls' | 'a11y' | 'lang' = 'video', extra: Extra = {}): SettingsScreenModel => ({ ...common, ...extra, from: 'title', tab })

const callbacks = () => ({ back: vi.fn(), change: vi.fn(), rebind: vi.fn(), resetTab: vi.fn(), search: vi.fn(), selectTab: vi.fn(), showGuideAgain: vi.fn() })
const mount = (spies = callbacks()) => {
  document.body.replaceChildren()
  return { spies, view: createSettingsScreenView(document, document.body, spies) }
}
const find = (selector: string): HTMLElement => document.querySelector<HTMLElement>(selector) ?? document.createElement('i')
const byId = (id: string): HTMLElement => document.getElementById(id) ?? document.createElement('i')
const tab = (name: string): HTMLElement => find(`[data-testid="btn-S12-tab-${name}"]`)
const rowOf = (id: string): HTMLElement => byId(`S12-label-${id}`).parentElement?.parentElement ?? document.createElement('i')
const lineOf = (id: string): HTMLElement => byId(`S12-label-${id}`).parentElement ?? document.createElement('i')
const keyButton = (index: number): HTMLElement => find(`[data-testid="btn-S12-key-${index}"]`)
const en = (key: keyof typeof SCREEN_STRINGS): string => SCREEN_STRINGS[key].en
const press = (element: HTMLElement, key: string): boolean => element.dispatchEvent(new KeyboardEvent('keydown', { bubbles: true, cancelable: true, key }))
const type = (value: string): void => {
  const input = find('[data-testid="search-S12"]')
  if (input instanceof HTMLInputElement) { input.value = value }
  input.dispatchEvent(new Event('input', { bubbles: true }))
}
const visibleTabs = (): ReadonlyArray<string> => [...document.querySelectorAll<HTMLElement>('[role="tab"]')].filter((element) => !element.hidden).map((element) => element.id)

describe('settings screen view', () => {
  it('starts closed and opens with the origin as its state', () => {
    const { view } = mount()
    const root = find('[data-screen="S12"]')
    expect(root.hidden).toBe(true)
    expect(view.overlayTags()).toEqual([])
    view.render(paused())
    expect(root.hidden).toBe(false)
    expect(root.getAttribute('data-screen-state')).toBe('pause')
    expect(root.getAttribute('role')).toBe('dialog')
    expect(root.getAttribute('aria-modal')).toBe('true')
    expect(byId('S12-title').textContent).toBe(en('settings.title'))
    expect(view.overlayTags()).toEqual(['settings'])
    view.render(titled())
    expect(root.getAttribute('data-screen-state')).toBe('title')
    view.render(undefined)
    expect(root.hidden).toBe(true)
    expect(view.overlayTags()).toEqual([])
    view.render(paused())
    view.destroy()
    expect(root.hidden).toBe(true)
    expect(view.overlayTags()).toEqual([])
  })

  it('lists the Game tab only when opened from the pause menu', () => {
    const { view } = mount()
    view.render(titled())
    expect(visibleTabs()).toEqual(['S12-tab-video', 'S12-tab-audio', 'S12-tab-controls', 'S12-tab-a11y', 'S12-tab-lang'])
    view.render(paused())
    expect(visibleTabs()).toContain('S12-tab-game')
  })

  it('marks the selected tab with state and keeps one tab in the tab order', () => {
    const { view } = mount()
    view.render(paused('audio'))
    expect(tab('audio').getAttribute('aria-selected')).toBe('true')
    expect(tab('audio').getAttribute('tabindex')).toBe('0')
    expect(tab('video').getAttribute('aria-selected')).toBe('false')
    expect(tab('video').getAttribute('tabindex')).toBe('-1')
    expect(find('[role="tabpanel"]').getAttribute('aria-labelledby')).toBe('S12-tab-audio')
    expect(tab('audio').textContent).toBe(en('settings.tab.audio'))
  })

  it('selects a tab by click', () => {
    const { spies, view } = mount()
    view.render(paused())
    tab('controls').click()
    expect(spies.selectTab).toHaveBeenCalledWith('controls')
  })

  it('moves between the visible tabs with the arrow keys and wraps around', () => {
    const { spies, view } = mount()
    view.render(titled('lang'))
    const focus = vi.spyOn(tab('video'), 'focus')
    expect(press(tab('lang'), 'ArrowDown')).toBe(false)
    expect(spies.selectTab).toHaveBeenLastCalledWith('video')
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    press(tab('video'), 'ArrowUp')
    expect(spies.selectTab).toHaveBeenLastCalledWith('lang')
    press(tab('video'), 'ArrowDown')
    expect(spies.selectTab).toHaveBeenLastCalledWith('audio')
  })

  it('leaves other keys to the browser', () => {
    const { spies, view } = mount()
    view.render(paused())
    expect(press(tab('video'), 'a')).toBe(true)
    expect(spies.selectTab).not.toHaveBeenCalled()
  })

  it('focuses the selected tab once without scrolling', () => {
    const { view } = mount()
    const focus = vi.spyOn(HTMLElement.prototype, 'focus')
    view.render(paused('audio'))
    expect(focus).toHaveBeenCalledTimes(1)
    expect(focus).toHaveBeenCalledWith({ preventScroll: true })
    expect(document.activeElement).toBe(tab('audio'))
    view.render(paused('audio'))
    expect(focus).toHaveBeenCalledTimes(1)
    view.destroy()
    view.render(paused('audio'))
    expect(focus).toHaveBeenCalledTimes(2)
    focus.mockRestore()
  })

  it('shows only the rows of the selected tab', () => {
    const { view } = mount()
    view.render(paused('video'))
    expect(rowOf('fov').hidden).toBe(false)
    expect(rowOf('volMaster').hidden).toBe(true)
    view.render(paused('audio'))
    expect(rowOf('fov').hidden).toBe(true)
    expect(rowOf('volMaster').hidden).toBe(false)
  })

  it('reports a slider change as a branded number and shows its value with the unit', () => {
    const { spies, view } = mount()
    view.render(paused())
    expect(lineOf('renderDistance').textContent).toContain('8 chunks')
    expect(lineOf('fov').textContent).toContain('70°')
    expect(lineOf('brightness').textContent).toContain('50%')
    const slider = find('[data-testid="slider-S12-fov"]')
    expect(slider.getAttribute('min')).toBe('50')
    expect(slider.getAttribute('max')).toBe('110')
    expect(slider.getAttribute('aria-labelledby')).toBe('S12-label-fov')
    if (slider instanceof HTMLInputElement) { expect(slider.value).toBe('70'); slider.value = '90' }
    slider.dispatchEvent(new Event('input', { bubbles: true }))
    expect(spies.change).toHaveBeenCalledWith({ id: 'fov', value: 90 })
    view.render(paused('video', { sliders: { ...common.sliders, fov: count(95) } }))
    expect(lineOf('fov').textContent).toContain('95°')
    if (slider instanceof HTMLInputElement) { expect(slider.value).toBe('95') }
  })

  it('shows the render distance suggested for this device under the render distance slider', () => {
    const { view } = mount()
    view.render(paused('video', { suggestedDistance: count(5) }))
    const hint = rowOf('renderDistance').querySelector('p')
    expect(hint?.textContent).toBe('Suggested for this device: 5')
    expect(rowOf('fov').textContent).not.toContain('Suggested')
    view.render(paused('video', { suggestedDistance: count(8) }))
    expect(hint?.textContent).toBe('Suggested for this device: 8')
  })

  it('pins the range of every slider to the specification', () => {
    const ranges = Object.fromEntries(SETTINGS_ITEMS.flatMap((item) => (item.kind === 'slider' ? [[item.id, [item.min, item.max]]] : [])))
    expect(ranges).toEqual({
      brightness: [0, 100], deadzone: [0, 30], fov: [50, 110], renderDistance: [2, 16], renderScale: [50, 100],
      sensitivity: [1, 200], stickSensitivity: [1, 200], volAmbient: [0, 100], volMaster: [0, 100], volMusic: [0, 100], volSfx: [0, 100],
    })
  })

  it('reports each choice with its own id and a value that belongs to it', () => {
    const { spies, view } = mount()
    view.render(paused('video'))
    find('[data-testid="btn-S12-quality-low"]').click()
    view.render(paused('a11y'))
    find('[data-testid="btn-S12-uiScale-xl"]').click()
    find('[data-testid="btn-S12-colorblind-tritan"]').click()
    view.render(paused('lang'))
    find('[data-testid="btn-S12-language-ja"]').click()
    view.render(paused('game'))
    find('[data-testid="btn-S12-difficulty-hard"]').click()
    expect(spies.change.mock.calls.map(([change]) => change)).toEqual([
      { id: 'quality', value: 'low' }, { id: 'uiScale', value: 'xl' }, { id: 'colorblind', value: 'tritan' },
      { id: 'language', value: 'ja' }, { id: 'difficulty', value: 'hard' },
    ])
  })

  it('rejects a choice id paired with another choice value at compile time', () => {
    // @ts-expect-error a quality setting cannot take a language value
    const mismatched: SettingChange = { id: 'quality', value: 'ja' }
    expect(mismatched.id).toBe('quality')
  })

  it('shows a toggle as a switch with a glyph, a word, and a border color', () => {
    const { spies, view } = mount()
    view.render(paused())
    const on = find('[data-testid="toggle-S12-clouds"]')
    const off = find('[data-testid="toggle-S12-fullscreen"]')
    expect(on.getAttribute('role')).toBe('switch')
    expect(on.getAttribute('aria-checked')).toBe('true')
    expect(on.textContent).toBe(`● ${en('common.on')}`)
    expect(on.style.borderColor).toBe(PALETTE_VAR.statusOk)
    expect(off.getAttribute('aria-checked')).toBe('false')
    expect(off.textContent).toBe(`○ ${en('common.off')}`)
    expect(off.style.borderColor).toBe(PALETTE_VAR.slotBorder)
    off.click()
    expect(spies.change).toHaveBeenCalledWith({ id: 'fullscreen', value: true })
    on.click()
    expect(spies.change).toHaveBeenCalledWith({ id: 'clouds', value: false })
  })

  it('shows the description of a toggle', () => {
    const { view } = mount()
    view.render(paused())
    expect(rowOf('adaptive').textContent).toContain(en('settings.adaptiveDesc'))
  })

  it('shows a choice as a radio group and reports the picked value', () => {
    const { spies, view } = mount()
    view.render(paused())
    const group = find('[role="radiogroup"]')
    expect(group.getAttribute('aria-labelledby')).toBe('S12-label-quality')
    const high = find('[data-testid="btn-S12-quality-high"]')
    const low = find('[data-testid="btn-S12-quality-low"]')
    expect(high.getAttribute('role')).toBe('radio')
    expect(high.getAttribute('aria-checked')).toBe('true')
    expect(high.textContent).toBe(`● ${en('settings.quality.high')}`)
    expect(low.getAttribute('aria-checked')).toBe('false')
    expect(low.textContent).toBe(`○ ${en('settings.quality.low')}`)
    low.click()
    expect(spies.change).toHaveBeenCalledWith({ id: 'quality', value: 'low' })
  })

  it('names the languages in their own language and marks their language', () => {
    const { view } = mount()
    view.render(paused('lang'))
    const ja = find('[data-testid="btn-S12-language-ja"]')
    expect(ja.textContent).toBe('○ 日本語')
    expect(ja.getAttribute('lang')).toBe('ja')
    expect(find('[data-testid="btn-S12-language-en"]').textContent).toBe('● English')
    expect(find('[data-testid="btn-S12-quality-high"]').hasAttribute('lang')).toBe(false)
  })

  it('locks the difficulty for a guest and says why', () => {
    const { view } = mount()
    view.render(paused('game', { difficultyLocked: true }))
    const hard = find('[data-testid="btn-S12-difficulty-hard"]')
    expect(hard.hasAttribute('disabled')).toBe(true)
    expect(rowOf('difficulty').textContent).toContain(en('settings.difficultyHostOnly'))
    expect(find('[data-testid="btn-S12-difficulty-hard"]').parentElement?.nextElementSibling?.hasAttribute('hidden')).toBe(false)
    view.render(paused('game'))
    expect(hard.hasAttribute('disabled')).toBe(false)
    expect(rowOf('difficulty').querySelector('p')?.hasAttribute('hidden')).toBe(true)
  })

  it('never shows the host-only note on a choice other than the difficulty', () => {
    const { view } = mount()
    view.render(paused('video', { difficultyLocked: true }))
    const notes = [...rowOf('quality').querySelectorAll('p')]
    expect(notes.every((note) => note.hidden)).toBe(true)
  })

  it('offers the first-controls guide again from the Game tab', () => {
    const { spies, view } = mount()
    view.render(paused('game'))
    find('[data-testid="btn-S12-onboarding"]').click()
    expect(spies.showGuideAgain).toHaveBeenCalledTimes(1)
    expect(rowOf('autosave').textContent).toContain(en('settings.autosaveValue'))
  })

  it('lists the key bindings with their state and reports the row that was activated', () => {
    const { spies, view } = mount()
    view.render(paused('controls'))
    expect(keyButton(0).textContent).toBe('W')
    expect(keyButton(1).textContent).toBe(en('settings.keyUnbound'))
    expect(keyButton(2).style.borderColor).toBe(PALETTE_VAR.statusWarn)
    expect(keyButton(3).textContent).toBe(en('common.pressKey'))
    expect(keyButton(3).style.borderColor).toBe(PALETTE_VAR.screenText)
    expect(keyButton(0).style.borderColor).toBe(PALETTE_VAR.slotBorder)
    keyButton(2).click()
    expect(spies.rebind).toHaveBeenCalledWith(2)
    expect(document.body.textContent).toContain(en('settings.keyHelp'))
  })

  it('shows the listening state over a conflict on the same row', () => {
    const { view } = mount()
    view.render(paused('controls', { keys: [{ action: text('Jump'), conflict: true, key: text('Space'), listening: true }] }))
    expect(keyButton(0).style.borderColor).toBe(PALETTE_VAR.screenText)
    expect(keyButton(0).textContent).toBe(en('common.pressKey'))
  })

  it('hides the rows of bindings that are gone', () => {
    const { view } = mount()
    view.render(paused('controls'))
    view.render(paused('controls', { keys: common.keys.slice(0, 1) }))
    expect(keyButton(0).closest('li')?.hidden).toBe(false)
    expect(keyButton(1).closest('li')?.hidden).toBe(true)
  })

  it('says which two actions share a key', () => {
    const { view } = mount()
    const alert = (): HTMLElement => find('[role="alert"]')
    view.render(paused('controls'))
    expect(alert().textContent).toBe('')
    view.render(paused('controls', { conflict: { a: text('Sneak'), b: text('Sprint'), key: text('Shift') } }))
    expect(alert().textContent).toBe('"Sneak" and "Sprint" use the same key (Shift). This binding is off until you change one.')
    view.render(paused('controls'))
    expect(alert().textContent).toBe('')
  })

  it('shows the key list and the gamepad note on the Controls tab only', () => {
    const { view } = mount()
    view.render(paused('controls'))
    expect(find('[data-testid="btn-S12-key-0"]').closest('div[hidden]')).toBeNull()
    expect(document.body.textContent).toContain(en('settings.gamepadNone'))
    view.render(paused('video'))
    expect(keyButton(0).closest('div[hidden]')).not.toBeNull()
  })

  it('drops the no-gamepad note once a gamepad is connected', () => {
    const { view } = mount()
    view.render(paused('controls', { gamepadConnected: true }))
    const note = [...document.querySelectorAll('p')].find((line) => line.textContent === en('settings.gamepadNone'))
    expect(note?.hidden).toBe(true)
    view.render(paused('controls'))
    expect(note?.hidden).toBe(false)
  })

  it('reports the typed search text', () => {
    const { spies, view } = mount()
    view.render(paused())
    type('fov')
    expect(spies.search).toHaveBeenCalledWith('fov')
  })

  it('filters the rows by the search text and marks the match in the label', () => {
    const { view } = mount()
    view.render(paused('video', { query: text('field') }))
    expect(rowOf('fov').hidden).toBe(false)
    expect(rowOf('brightness').hidden).toBe(true)
    const spans = byId('S12-label-fov').querySelectorAll('span')
    expect([...spans].map((span) => span.textContent)).toEqual(['', 'Field', ' of view'])
    expect(spans[1]?.style.textDecoration).toBe('underline')
    view.render(paused('video', { query: text('') }))
    expect([...byId('S12-label-fov').querySelectorAll('span')].map((span) => span.textContent)).toEqual(['Field of view', '', ''])
  })

  it('matches the description as well as the label', () => {
    const { view } = mount()
    view.render(paused('video', { query: text('refraction') }))
    expect(rowOf('adaptive').hidden).toBe(false)
    expect(rowOf('fov').hidden).toBe(true)
  })

  it('writes the search text back into the box', () => {
    const { view } = mount()
    view.render(paused('video', { query: text('fov') }))
    const input = find('[data-testid="search-S12"]')
    expect(input instanceof HTMLInputElement && input.value).toBe('fov')
    view.render(paused('video', { query: text('fov') }))
    expect(input instanceof HTMLInputElement && input.value).toBe('fov')
  })

  it('hides a tab without a hit and says so when the selected tab has none', () => {
    const { view } = mount()
    view.render(paused('video', { query: text('master') }))
    expect(visibleTabs()).toEqual(['S12-tab-audio'])
    expect(document.body.textContent).toContain(en('common.noResults'))
    expect(tab('audio').getAttribute('tabindex')).toBe('0')
    view.render(paused('audio', { query: text('master') }))
    const none = [...document.querySelectorAll('p')].find((line) => line.textContent === en('common.noResults'))
    expect(none?.hidden).toBe(true)
  })

  it('keeps the selected tab in the tab order when it has hits', () => {
    const { view } = mount()
    view.render(paused('audio', { query: text('master') }))
    expect(tab('audio').getAttribute('tabindex')).toBe('0')
  })

  it('leaves no tab in the tab order when nothing matches at all', () => {
    const { view } = mount()
    view.render(paused('video', { query: text('zzzz') }))
    expect(visibleTabs()).toEqual([])
  })

  it('hides the key list while searching', () => {
    const { view } = mount()
    view.render(paused('controls', { query: text('sens') }))
    expect(keyButton(0).closest('div[hidden]')).not.toBeNull()
    expect(rowOf('sensitivity').hidden).toBe(false)
  })

  it('resets a tab and goes back', () => {
    const { spies, view } = mount()
    view.render(paused())
    find('[data-testid="btn-S12-reset"]').click()
    find('[data-testid="btn-S12-back"]').click()
    expect(spies.resetTab).toHaveBeenCalledTimes(1)
    expect(spies.back).toHaveBeenCalledTimes(1)
    expect(find('[data-testid="btn-S12-back"]').textContent).toBe(en('common.back'))
    expect(find('[data-testid="btn-S12-reset"]').textContent).toBe(en('common.resetTab'))
  })

  it('shows the save state as text and as a color', () => {
    const { view } = mount()
    view.render(paused())
    const status = find('[role="status"]')
    expect(status.textContent).toBe(en('common.saved'))
    expect(status.style.color).toBe(PALETTE_VAR.inkMuted)
    view.render(paused('video', { saved: false }))
    expect(status.textContent).toBe(en('common.saveFailed'))
    expect(status.style.color).toBe(PALETTE_VAR.statusWarn)
  })

  it('labels the search box without a visible label', () => {
    const { view } = mount()
    view.render(paused())
    expect(find('label[for="S12-search"]').textContent).toBe(en('settings.search'))
    expect(find('[data-testid="search-S12"]').getAttribute('type')).toBe('search')
  })

  it('renders in Japanese when the document language is Japanese', () => {
    const { view } = mount()
    applyUiLanguage(document.body, 'ja')
    view.render(paused())
    expect(byId('S12-title').textContent).toBe(SCREEN_STRINGS['settings.title'].ja)
    expect(tab('audio').textContent).toBe(SCREEN_STRINGS['settings.tab.audio'].ja)
  })

  it('never gives a toggled element an inline display', () => {
    const { view } = mount()
    view.render(paused('controls', { difficultyLocked: true }))
    view.render(paused('game', { query: text('a') }))
    const toggled = [...document.querySelectorAll<HTMLElement>('[hidden]')]
    expect(toggled.length).toBeGreaterThan(0)
    expect(toggled.filter((element) => element.style.display !== '')).toEqual([])
    expect(find('[data-screen="S12"]').style.display).toBe('')
  })

  it('gives every control a target of at least 44 pixels', () => {
    const { view } = mount()
    view.render(paused('controls'))
    const small = [...document.querySelectorAll<HTMLElement>('button, input')].filter((element) => Number.parseInt(element.style.minHeight, 10) < 44)
    expect(small).toEqual([])
  })
})

describe('settings screen view: rows the host implements', () => {
  it('hides the rows that are not offered and the tabs left without any', () => {
    const { view } = mount()
    view.render(paused('audio', { rows: ['volMaster', 'volSfx', 'keys', 'language'] }))
    expect(rowOf('volMaster').hidden).toBe(false)
    expect(rowOf('volMusic').hidden).toBe(true)
    expect(visibleTabs()).toEqual(['S12-tab-audio', 'S12-tab-controls', 'S12-tab-lang'])
  })

  it('counts an offered key list as content of the controls tab', () => {
    const { view } = mount()
    view.render(paused('controls', { rows: ['keys'] }))
    expect(visibleTabs()).toEqual(['S12-tab-controls'])
    expect(keyButton(0).closest('[hidden]')).toBeNull()
    expect(find('[role="tabpanel"]').textContent).toContain(en('settings.keys'))
    const emptyNote = [...document.querySelectorAll<HTMLElement>('p')].find((element) => element.textContent === en('common.noResults'))
    expect(emptyNote?.hidden).toBe(true)
  })

  it('leaves out a key list that is not offered', () => {
    const { view } = mount()
    view.render(paused('controls', { rows: ['sensitivity'] }))
    expect(keyButton(0).closest('[hidden]')).not.toBeNull()
  })

  it('shows the first tab with content when the requested one has no offered row', () => {
    const { view } = mount()
    view.render(paused('video', { rows: ['volMaster'] }))
    expect(rowOf('volMaster').hidden).toBe(false)
    expect(visibleTabs()).toEqual(['S12-tab-audio'])
    expect(find('[role="tabpanel"]').getAttribute('aria-labelledby')).toBe('S12-tab-audio')
  })

  it('falls back to a tab of the title screen when opened from the title', () => {
    const { view } = mount()
    view.render(titled('video', { rows: ['volMaster'] }))
    expect(find('[role="tabpanel"]').getAttribute('aria-labelledby')).toBe('S12-tab-audio')
  })

  it.each([paused('video', { rows: [] }), titled('video', { rows: [] })])('keeps the requested tab when no tab has content (%#)', (model) => {
    const { view } = mount()
    view.render(model)
    expect(visibleTabs()).toEqual([])
    expect(find('[role="tabpanel"]').getAttribute('aria-labelledby')).toBe('S12-tab-video')
  })

  it('does not find a row that is not offered', () => {
    const { view } = mount()
    view.render(paused('video', { query: text(en('settings.renderDistance')), rows: ['showFps'] }))
    expect(rowOf('renderDistance').hidden).toBe(true)
    expect(visibleTabs()).toEqual([])
  })
})
